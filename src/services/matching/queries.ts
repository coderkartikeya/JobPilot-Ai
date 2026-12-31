import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getEmbeddingService } from "../ai/embeddings";
import { PAGE_SIZE } from "../jobs/discovery/filters";
import { CARD_COLUMNS, type JobCardData } from "../jobs/discovery/job-queries";
import { isCurrent, loadMatchProfile } from "./profile";
import { matchReportSchema, type MatchReport, type Weights } from "./types";

/** A run that has been going this long has died. */
const RUN_LIMIT_MS = 10 * 60_000;

const currentProfile = cache(async () => {
  const user = await requireUser();
  return loadMatchProfile(await createClient(), user.id);
});

export type MatchStatus = { state: "none" | "running" | "outdated" | "failed" | "ready"; unscored: number };

export async function getMatchStatus(): Promise<MatchStatus> {
  const user = await requireUser();
  const db = await createClient();
  const [{ hash }, { data, error }] = await Promise.all([
    currentProfile(),
    db.from("match_state").select("*").eq("user_id", user.id).maybeSingle(),
  ]);
  if (error) throw new Error("Could not load your match status", { cause: error });
  if (!data) return { state: "none", unscored: 0 };
  const alive = data.status === "running" && Date.now() - new Date(data.started_at).getTime() < RUN_LIMIT_MS;
  const state = alive ? "running" : data.status === "failed" ? "failed" : data.status === "running" || data.profile_hash !== hash ? "outdated" : "ready";
  return { state, unscored: data.unscored_count };
}

export async function listRecommended(page: number) {
  const user = await requireUser();
  const db = await createClient();
  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await db
    .from("job_matches")
    .select(`match_score, jobs!inner(${CARD_COLUMNS}, saved_jobs(job_id))`, { count: "exact" })
    .eq("user_id", user.id).eq("recommended", true)
    .is("jobs.duplicate_of", null).neq("jobs.status", "expired")
    .order("match_score", { ascending: false })
    .order("jobs(posted_at)", { ascending: false, nullsFirst: false }).order("job_id")
    .range(from, from + PAGE_SIZE - 1);
  if (error && error.code !== "PGRST103") throw new Error("Could not load recommended jobs", { cause: error });
  return {
    jobs: (data ?? []).map(({ jobs: job, match_score }): JobCardData => ({ ...job, job_matches: [{ match_score }] })),
    total: count ?? 0,
    now: Date.now(),
  };
}

/** The saved analysis, or null when there is none or the job or profile has changed since. */
export async function getMatchReport(jobId: string): Promise<MatchReport | null> {
  const user = await requireUser();
  const db = await createClient();
  const [{ hash }, { data, error }] = await Promise.all([
    currentProfile(),
    db.from("job_matches").select("result, input_hash, jobs(content_hash)").eq("user_id", user.id).eq("job_id", jobId).maybeSingle(),
  ]);
  if (error) throw new Error("Could not load the match analysis", { cause: error });
  if (!data?.jobs || !isCurrent(data.input_hash, hash, data.jobs.content_hash)) return null;
  return matchReportSchema.safeParse(data.result).data ?? null;
}

export async function getMatchSettings(): Promise<{ weights: Weights; semantic: string | null }> {
  return { weights: (await currentProfile()).profile.weights, semantic: getEmbeddingService()?.label ?? null };
}
