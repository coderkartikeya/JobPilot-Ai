import "server-only";
import { z } from "zod";
import { publicEnv } from "@/config/env";

const settingsSchema = z.object({ external: z.object({ google: z.boolean().default(false) }) });

/** Asks Supabase whether Google is configured, so we never show a button that fails. */
export async function isGoogleEnabled(): Promise<boolean> {
  try {
    const { supabaseUrl, supabaseKey } = publicEnv();
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseKey },
      signal: AbortSignal.timeout(3000),
    });
    return settingsSchema.parse(await response.json()).external.google;
  } catch {
    return false;
  }
}
