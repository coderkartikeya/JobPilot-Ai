import "server-only";
import { z } from "zod";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";
import { ADAPTERS } from "../adapters";
import { normalize, NORMALIZER_VERSION } from "../normalization/normalize";
import { buildSkillMatchers } from "../normalization/skills";
import { BOARD_KINDS, normalizedJobSchema, type JobSourceAdapter, type NormalizedJob } from "../types";

const BATCH_SIZE = 100;
const stateSchema = z.object({ etag: z.string().nullable(), version: z.number() }).catch({ etag: null, version: 0 });

export type SyncResult = {
  status: "succeeded" | "partial" | "skipped";
  fetched: number;
  created: number;
  updated: number;
  expired: number;
  rejected: number;
};

/** Throws on error. Writes return no data, so only use the result of reads. */
function check<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

/** Normalizes and validates each posting. One malformed posting never fails the board. */
export function prepareJobs(
  adapter: JobSourceAdapter, raw: unknown[], company: string, matchers: ReturnType<typeof buildSkillMatchers>,
) {
  const jobs = new Map<string, NormalizedJob>();
  const problems: string[] = [];
  for (const item of raw) {
    try {
      const fields = adapter.normalizeJob(item);
      if (!fields) continue;
      const job = normalizedJobSchema.parse(normalize(fields, { company, matchers }));
      jobs.set(job.external_job_id, job);
    } catch (error) {
      problems.push(error instanceof z.ZodError ? z.prettifyError(error) : String(error));
    }
  }
  return { jobs: [...jobs.values()], problems };
}

/** Fetch → normalize → validate → save, for one board. Safe to retry at any point. */
export async function syncSource(db: AdminClient, sourceId: string): Promise<SyncResult> {
  const source = check(await db.from("job_sources").select("*").eq("id", sourceId).single());
  const kind = BOARD_KINDS.find((value) => value === source.kind);
  const none = { fetched: 0, created: 0, updated: 0, expired: 0, rejected: 0 };
  if (!source.enabled || !kind) return { status: "skipped", ...none };

  const run = check(await db.from("ingestion_runs").insert({ source_id: sourceId }).select("id, started_at").single());
  try {
    const adapter = ADAPTERS[kind];
    const state = stateSchema.parse(source.sync_state);
    const etag = state.version === NORMALIZER_VERSION ? state.etag : null;
    const response = await adapter.fetchJobs(source.identifier, etag);

    const result: SyncResult = { status: "succeeded", ...none };
    let problems: string[] = [];
    if (response.status === "ok") {
      const taxonomy = check(await db.from("skills").select("name, aliases"));
      const prepared = prepareJobs(adapter, response.jobs, source.name, buildSkillMatchers(taxonomy));
      problems = prepared.problems;
      result.fetched = response.jobs.length;
      result.rejected = problems.length;
      if (problems.length > 0) result.status = "partial";
      if (prepared.jobs.length === 0 && problems.length > 0) {
        throw new Error(`None of the ${problems.length} postings could be read. ${problems[0]}`);
      }
      for (let i = 0; i < prepared.jobs.length; i += BATCH_SIZE) {
        const counts = check(
          await db.rpc("ingest_jobs", { p_source_id: sourceId, p_jobs: prepared.jobs.slice(i, i + BATCH_SIZE) as Json }),
        )[0];
        result.created += counts?.created_count ?? 0;
        result.updated += counts?.updated_count ?? 0;
      }
    }
    // Unreadable postings would look "missing", so don't expire anything on a partial run.
    if (result.status === "succeeded") {
      result.expired = check(
        await db.rpc("finish_source_sync", {
          p_source_id: sourceId, p_started_at: run.started_at, p_unchanged: response.status === "unchanged",
        }),
      );
    }

    const finishedAt = new Date().toISOString();
    const error = problems.length ? `${problems.length} postings skipped. First: ${problems[0]}`.slice(0, 1000) : null;
    check(
      await db.from("job_sources").update({
        last_synced_at: finishedAt,
        last_error: error,
        // Saved last: a failed run must not make the next one think nothing changed.
        ...(response.status === "ok" && {
          sync_state: { etag: result.status === "succeeded" ? response.etag : null, version: NORMALIZER_VERSION },
        }),
      }).eq("id", sourceId),
    );
    check(
      await db.from("ingestion_runs").update({
        status: result.status === "partial" ? "partial" : "succeeded", error, finished_at: finishedAt,
        fetched_count: result.fetched, created_count: result.created, updated_count: result.updated,
        expired_count: result.expired, rejected_count: result.rejected,
      }).eq("id", run.id),
    );
    return result;
  } catch (cause) {
    const message = (cause instanceof Error ? cause.message : String(cause)).slice(0, 1000);
    console.error("Source sync failed", { sourceId, kind, identifier: source.identifier, message });
    await db.from("ingestion_runs").update({ status: "failed", error: message, finished_at: new Date().toISOString() }).eq("id", run.id);
    await db.from("job_sources").update({ last_error: message }).eq("id", sourceId);
    throw cause;
  }
}
