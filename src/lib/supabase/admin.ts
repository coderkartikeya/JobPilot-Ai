import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/config/env";
import { supabaseSecretKey } from "@/config/env.server";
import type { Database } from "@/types/database";

/** Bypasses Row Level Security. Background jobs only, never while serving a user request. */
export const createAdminClient = () =>
  createClient<Database>(publicEnv().supabaseUrl, supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
export type AdminClient = ReturnType<typeof createAdminClient>;
