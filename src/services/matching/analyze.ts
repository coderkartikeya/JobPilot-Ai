import "server-only";
import { cosine, getEmbeddingService } from "../ai/embeddings";
import { inputHash, loadMatchProfile, type Db } from "./profile";
import { JOB_COLUMNS, toRow, vectorKey } from "./refresh";
import { scoreJob } from "./score";
import { jobText, profileText } from "./texts";
import type { MatchReport } from "./types";

/** Scores one job now and saves the result. Null when the job doesn't exist or isn't visible. */
export async function analyzeJob(db: Db, userId: string, jobId: string): Promise<MatchReport | null> {
  const [{ profile, hash }, job] = await Promise.all([
    loadMatchProfile(db, userId),
    db.from("jobs").select(`${JOB_COLUMNS}, description`).eq("id", jobId).maybeSingle(),
  ]);
  if (job.error) throw new Error("Could not load this job", { cause: job.error });
  if (!job.data) return null;

  const service = getEmbeddingService();
  let similarity: number | null = null;
  if (service) {
    try {
      const [mine, theirs] = await service.embed([profileText(profile), jobText(job.data.title, job.data.description)], { timeoutMs: 6_000, attempts: 1 });
      similarity = cosine(mine!, theirs!);
    } catch (error) {
      console.error("Analyzing without wording similarity", error);
    }
  }
  const scored = scoreJob(profile, job.data, similarity);
  const key = inputHash(hash, job.data.content_hash, service && similarity !== null ? vectorKey(service) : null);
  const { error } = await db.from("job_matches").upsert(toRow(userId, profile, jobId, scored, key), { onConflict: "user_id,job_id" });
  if (error) throw new Error("Could not save the analysis", { cause: error });
  return scored.report;
}
