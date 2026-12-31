import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";
import { getEmbeddingService, toVector, type EmbeddingService } from "../ai/embeddings";
import { inputHash, isCurrent, loadMatchProfile, type Db } from "./profile";
import { scoreJob } from "./score";
import { jobText, profileText, TEXT_VERSION } from "./texts";
import type { MatchProfile, ScoredJob } from "./types";

/** The API returns at most 1,000 rows a call. */
const PAGE = 1000;
const WRITE_BATCH = 250;
const EMBED_BATCH = 50;

export const JOB_COLUMNS =
  "id, title, location, country, work_mode, employment_type, experience_min_years, experience_max_years, required_skills, preferred_skills, salary_currency, salary_annual_max, content_hash" as const;

type MatchRow = Database["public"]["Tables"]["job_matches"]["Insert"];
export const vectorKey = (service: EmbeddingService) => `${service.modelKey}@${TEXT_VERSION}`;

export function toRow(userId: string, profile: MatchProfile, jobId: string, { report, recommended }: ScoredJob, hash: string): MatchRow {
  return {
    user_id: userId, job_id: jobId, match_score: report.score, recommended, input_hash: hash, result: report,
    resume_version_id: profile.resume?.versionId ?? null,
    score_breakdown: Object.fromEntries(report.parts.map((part) => [part.key, part.score])),
    matched_skills: report.matchedSkills, missing_skills: report.missingSkills,
    method: report.semantic ? "semantic" : "deterministic",
  };
}

/** Foreign key error for the background client; for a user, the row policy notices first. */
const JOB_DELETED = ["23503", "42501"];
const LOOKUP_BATCH = 100;

/** Saves rows that belong to jobs. If a job was deleted meanwhile, saves the others. */
export async function saveForJobs<T extends { job_id: string }>(
  db: Db, rows: T[], save: (rows: T[]) => PromiseLike<{ error: { message: string; code: string } | null }>,
) {
  for (let left = rows, attempt = 0; left.length > 0; attempt++) {
    const { error } = await save(left);
    if (!error) return;
    if (!JOB_DELETED.includes(error.code) || attempt === 3) throw new Error(error.message);
    const existing = new Set<string>();
    for (let i = 0; i < left.length; i += LOOKUP_BATCH) {
      const found = await db.from("jobs").select("id").in("id", left.slice(i, i + LOOKUP_BATCH).map((row) => row.job_id));
      if (found.error) throw new Error(found.error.message);
      for (const job of found.data) existing.add(job.id);
    }
    const kept = left.filter((row) => existing.has(row.job_id));
    // Every job is still there, so the error was about something else.
    if (kept.length === left.length) throw new Error(error.message);
    left = kept;
  }
}

/** Embeds one batch of new or changed jobs. Returns how many, so callers can loop until it is 0. */
export async function embedPendingJobs(db: AdminClient, service: EmbeddingService, limit = 500): Promise<number> {
  const model = vectorKey(service);
  const { data: jobs, error } = await db.rpc("jobs_missing_embeddings", { p_model: model, p_limit: limit });
  if (error) throw new Error(error.message);
  for (let i = 0; i < jobs.length; i += EMBED_BATCH) {
    const batch = jobs.slice(i, i + EMBED_BATCH);
    const vectors = await service.embed(batch.map((job) => jobText(job.title, job.description)));
    const rows = batch.map((job, index) => ({ job_id: job.id, model, content_hash: job.content_hash, embedding: toVector(vectors[index]!) }));
    await saveForJobs(db, rows, (part) => db.from("job_embeddings").upsert(part));
  }
  return jobs.length;
}

async function embedProfile(service: EmbeddingService | null, profile: MatchProfile): Promise<string | null> {
  if (!service) return null;
  try {
    return toVector((await service.embed([profileText(profile)], { timeoutMs: 10_000, attempts: 1 }))[0]!);
  } catch (error) {
    console.error("Scoring without wording similarity", error);
    return null;
  }
}

/** Scores every open job against one profile version, writing only what changed. */
async function scoreAll(db: Db, userId: string, profile: MatchProfile, profileHash: string) {
  const service = getEmbeddingService();
  const vector = await embedProfile(service, profile);
  const model = service && vector ? vectorKey(service) : null;
  const counts = { scored: 0, unscored: 0, written: 0 };

  for (let after: string | null = null; ; ) {
    let query = db
      .from("jobs").select(`${JOB_COLUMNS}, job_matches(input_hash, match_score)`)
      .eq("job_matches.user_id", userId)
      .or(`created_by.is.null,created_by.eq.${userId}`)
      .is("duplicate_of", null).neq("status", "expired")
      .order("id").limit(PAGE);
    if (after) query = query.gt("id", after);
    const { data: jobs, error } = await query;
    if (error) throw new Error(error.message);

    const similar = new Map<string, number>();
    if (model && vector && jobs.length > 0) {
      const result = await db.rpc("job_similarities", { p_model: model, p_embedding: vector, p_job_ids: jobs.map((job) => job.id) });
      if (result.error) throw new Error(result.error.message);
      for (const row of result.data) similar.set(row.job_id, row.similarity);
    }

    const rows: MatchRow[] = [];
    for (const job of jobs) {
      const similarity = similar.get(job.id) ?? null;
      const hash = inputHash(profileHash, job.content_hash, similarity === null ? null : model);
      const stored = job.job_matches[0];
      // Same inputs. A score that used similarity isn't replaced just because the model is offline.
      const keep = stored && (stored.input_hash === hash || (similarity === null && isCurrent(stored.input_hash, profileHash, job.content_hash)));
      const scored = keep ? null : scoreJob(profile, job, similarity);
      if (scored) rows.push(toRow(userId, profile, job.id, scored, hash));
      counts[(scored ? scored.report.score : stored!.match_score) === null ? "unscored" : "scored"]++;
    }
    for (let i = 0; i < rows.length; i += WRITE_BATCH) {
      await saveForJobs(db, rows.slice(i, i + WRITE_BATCH), (part) => db.from("job_matches").upsert(part, { onConflict: "user_id,job_id" }));
    }
    counts.written += rows.length;
    if (jobs.length < PAGE) return counts;
    after = jobs.at(-1)!.id;
  }
}

export async function markRunning(db: Db, userId: string) {
  const { error } = await db.from("match_state").upsert({ user_id: userId, status: "running", started_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

/** Works with the user's own client or the background one. Safe to retry or run twice. */
export async function refreshMatches(db: Db, userId: string) {
  await markRunning(db, userId);
  try {
    for (let attempt = 0; ; attempt++) {
      const { profile, hash } = await loadMatchProfile(db, userId);
      const counts = await scoreAll(db, userId, profile, hash);
      // If the profile was edited meanwhile, these scores are already out of date.
      if (attempt < 2 && (await loadMatchProfile(db, userId)).hash !== hash) continue;
      const { error } = await db.from("match_state").update({
        status: "ready", profile_hash: hash, scored_count: counts.scored, unscored_count: counts.unscored, finished_at: new Date().toISOString(),
      }).eq("user_id", userId);
      if (error) throw new Error(error.message);
      return counts;
    }
  } catch (cause) {
    await db.from("match_state").update({ status: "failed", finished_at: new Date().toISOString() }).eq("user_id", userId);
    throw cause;
  }
}
