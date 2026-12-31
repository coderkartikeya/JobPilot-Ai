import "server-only";
import { after } from "next/server";
import { inngest, userMatchesRequested } from "@/inngest/client";
import { createClient } from "@/lib/supabase/server";
import { markRunning, refreshMatches } from "./refresh";

/** A failed send takes a couple of seconds to give up; people shouldn't wait for that. */
const QUEUE_TIMEOUT_MS = 2_500;

/**
 * Rescores in the background after a profile or weight change. Uses the worker when it answers;
 * otherwise scores in this process once the response is sent, so it also works without a worker.
 * Never throws: saving a profile must not fail because of scoring.
 */
export async function requestMatchRefresh(userId: string): Promise<boolean> {
  try {
    const db = await createClient();
    await markRunning(db, userId);
    after(async () => {
      try {
        const queued = await Promise.race([
          inngest.send(userMatchesRequested.create({ userId })).then(() => true, () => false),
          new Promise<false>((resolve) => setTimeout(() => resolve(false), QUEUE_TIMEOUT_MS)),
        ]);
        if (!queued) await refreshMatches(db, userId);
      } catch (error) {
        console.error("Refreshing matches failed", error);
      }
    });
    return true;
  } catch (error) {
    console.error("Could not start refreshing matches", error);
    return false;
  }
}
