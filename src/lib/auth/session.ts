import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = { id: string; email: string };

/** Verifies the JWT, once per request. Never trust the raw session cookie. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) return null;
  return { id: data.claims.sub, email: data.claims.email ?? "" };
});

export async function requireUser(): Promise<SessionUser> {
  return (await getUser()) ?? redirect("/login");
}
