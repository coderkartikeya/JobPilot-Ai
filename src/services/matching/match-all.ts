import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { getEmbeddingService } from "../ai/embeddings";
import { embedPendingJobs, refreshMatches } from "./refresh";

/** The Inngest functions' work in one call, for scripts that run without a worker. */
export async function matchAll(db: AdminClient, log: (line: string) => void) {
  const service = getEmbeddingService();
  if (!service) log("No AI provider set: scoring without wording similarity");
  else {
    try {
      let total = 0;
      for (let count = 1; count > 0; total += count) count = await embedPendingJobs(db, service);
      log(`${total} jobs embedded with ${service.label}`);
    } catch (error) {
      log(`Embedding stopped, continuing without it: ${error instanceof Error ? error.message : error}`);
    }
  }
  const { data, error } = await db.from("profiles").select("id").not("onboarded_at", "is", null);
  if (error) throw new Error(error.message);
  let failed = 0;
  for (const [index, { id }] of data.entries()) {
    const name = `Profile ${index + 1} of ${data.length}`;
    try {
      const counts = await refreshMatches(db, id);
      log(`${name}: ${counts.scored} scored, ${counts.unscored} without enough information, ${counts.written} updated`);
    } catch (cause) {
      failed++;
      log(`${name}: FAILED, ${cause instanceof Error ? cause.message : cause}`);
    }
  }
  if (failed > 0) throw new Error(`Scoring failed for ${failed} of ${data.length} profiles`);
}
