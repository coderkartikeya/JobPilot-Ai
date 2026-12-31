import { cron } from "inngest";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncSource } from "@/services/jobs/ingestion/sync-source";
import { getEmbeddingService } from "@/services/ai/embeddings";
import { embedPendingJobs, refreshMatches } from "@/services/matching/refresh";
import { inngest, jobsChanged, sourceSyncRequested, userMatchesRequested } from "./client";

/** Every six hours: queue one sync per enabled board, so one failure can't affect others. */
export const scheduleSyncs = inngest.createFunction(
  { id: "schedule-source-syncs", triggers: [cron("0 */6 * * *")] },
  async ({ step }) => {
    await step.run("expire-stale-jobs", async () => {
      const { error } = await createAdminClient().rpc("expire_stale_jobs");
      if (error) throw new Error(error.message);
    });
    const ids = await step.run("list-sources", async () => {
      const { data, error } = await createAdminClient().from("job_sources").select("id").eq("enabled", true);
      if (error) throw new Error(error.message);
      return data.map((source) => source.id);
    });
    if (ids.length > 0) {
      await step.sendEvent("queue-syncs", ids.map((sourceId) => sourceSyncRequested.create({ sourceId })));
    }
    return { queued: ids.length };
  },
);

export const syncSourceFunction = inngest.createFunction(
  {
    id: "sync-source",
    triggers: [sourceSyncRequested],
    retries: 3,
    concurrency: [{ limit: 3 }, { limit: 1, key: "event.data.sourceId" }],
  },
  async ({ event, step }) => {
    const result = await step.run("sync", () => syncSource(createAdminClient(), event.data.sourceId));
    if (result.created + result.updated > 0) await step.sendEvent("jobs-changed", jobsChanged.create({}));
    return result;
  },
);

const EMBED_PER_STEP = 500;
const MAX_EMBED_STEPS = 40;

/** Waits for a round of syncs to finish, so twenty boards cause one rescore, not twenty. */
export const matchNewJobs = inngest.createFunction(
  { id: "match-new-jobs", triggers: [jobsChanged], retries: 3, concurrency: 1, debounce: { period: "1m", timeout: "15m" } },
  async ({ step }) => {
    let embedded = 0;
    // Small steps, so none outlives a serverless function.
    for (let i = 0; i < MAX_EMBED_STEPS; i++) {
      const count = await step.run(`embed-${i}`, async () => {
        const service = getEmbeddingService();
        if (!service) return 0;
        try {
          return await embedPendingJobs(createAdminClient(), service, EMBED_PER_STEP);
        } catch (error) {
          // Scores still work without vectors, and the next sync picks up what is left.
          console.error("Embedding jobs stopped early", error);
          return 0;
        }
      });
      embedded += count;
      if (count < EMBED_PER_STEP) break;
    }
    const users = await step.run("list-users", async () => {
      const { data, error } = await createAdminClient().from("profiles").select("id").not("onboarded_at", "is", null);
      if (error) throw new Error(error.message);
      return data.map((profile) => profile.id);
    });
    if (users.length > 0) await step.sendEvent("score-users", users.map((userId) => userMatchesRequested.create({ userId })));
    return { embedded, users: users.length };
  },
);

export const refreshUserMatches = inngest.createFunction(
  { id: "refresh-user-matches", triggers: [userMatchesRequested], retries: 3, concurrency: [{ limit: 3 }, { limit: 1, key: "event.data.userId" }] },
  async ({ event, step }) => step.run("score", () => refreshMatches(createAdminClient(), event.data.userId)),
);

export const functions = [scheduleSyncs, syncSourceFunction, matchNewJobs, refreshUserMatches];
