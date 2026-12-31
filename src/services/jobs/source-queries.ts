import "server-only";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function isAdmin(): Promise<boolean> {
  await requireUser();
  const { data, error } = await (await createClient()).rpc("is_admin");
  return !error && data === true;
}

export async function listSources() {
  await requireUser();
  const db = await createClient();
  const [sources, stats, running] = await Promise.all([
    db.from("job_sources").select("id, kind, identifier, name, enabled, last_synced_at, last_error").order("name"),
    db.from("job_source_stats").select("*"),
    db.from("ingestion_runs").select("source_id").eq("status", "running"),
  ]);
  const error = sources.error ?? stats.error ?? running.error;
  if (error || !sources.data) throw new Error("Could not load job sources", { cause: error });
  const active = new Map(stats.data?.map((row) => [row.source_id, row.active_jobs ?? 0]));
  const busy = new Set(running.data?.map((row) => row.source_id));
  return {
    sources: sources.data.map((source) => ({ ...source, activeJobs: active.get(source.id) ?? 0, running: busy.has(source.id) })),
    now: Date.now(),
  };
}
export type SourceRow = Awaited<ReturnType<typeof listSources>>["sources"][number];
