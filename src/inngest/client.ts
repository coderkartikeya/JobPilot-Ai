import { eventType, Inngest } from "inngest";
import { z } from "zod";

export const inngest = new Inngest({ id: "jobpilot-ai" });

export const sourceSyncRequested = eventType("jobs/source.sync.requested", {
  schema: z.object({ sourceId: z.uuid() }),
});

/** Jobs were added or changed: embed them, then rescore everyone. */
export const jobsChanged = eventType("matching/jobs.changed", { schema: z.object({}) });

/** One person's profile or weights changed, or new jobs need scoring for them. */
export const userMatchesRequested = eventType("matching/user.refresh.requested", {
  schema: z.object({ userId: z.uuid() }),
});
