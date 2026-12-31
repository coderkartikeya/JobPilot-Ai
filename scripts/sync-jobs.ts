/**
 * Syncs every enabled board, then updates match scores, without Inngest. Run with: npm run jobs:sync
 * Pass --starter to add the starter companies first.
 */
import { STARTER_SOURCES } from "@/config/starter-sources";
import { createAdminClient } from "@/lib/supabase/admin";
import { addSource } from "@/services/jobs/ingestion/add-source";
import { syncSource } from "@/services/jobs/ingestion/sync-source";
import { matchAll } from "@/services/matching/match-all";

const CONCURRENCY = 4;

async function main() {
  const db = createAdminClient();
  if (process.argv.includes("--starter")) {
    for (const board of STARTER_SOURCES) {
      const { error } = await addSource(db, board);
      if (error && error.code !== "23505") throw new Error(`${board.name}: ${error.message}`);
    }
  }
  const { data: sources, error } = await db.from("job_sources").select("id, name, kind").eq("enabled", true).order("name");
  if (error) throw new Error(error.message);

  const queue = [...sources];
  let failed = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let source = queue.shift(); source; source = queue.shift()) {
        const started = Date.now();
        try {
          const r = await syncSource(db, source.id);
          console.log(
            `${source.name} (${source.kind}): ${r.status}, ${r.fetched} fetched, ${r.created} new, ${r.updated} updated, ` +
              `${r.expired} expired, ${r.rejected} rejected, ${((Date.now() - started) / 1000).toFixed(1)}s`,
          );
        } catch (cause) {
          failed++;
          console.error(`${source.name}: FAILED, ${cause instanceof Error ? cause.message : cause}`);
        }
      }
    }),
  );
  console.log(`${sources.length - failed} of ${sources.length} boards synced`);
  await matchAll(db, console.log);
  process.exitCode = failed ? 1 : 0;
}

void main();
