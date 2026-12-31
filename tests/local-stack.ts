import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/** Reads credentials from the running local stack, so tests can never touch a hosted project. */
function readStack() {
  const output = execFileSync("npx", ["supabase", "status", "-o", "env"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const env = Object.fromEntries([...output.matchAll(/^(\w+)="?([^"\n]*)"?$/gm)].map((m) => [m[1], m[2]]));
  const need = (key: string) => env[key] ?? fail(key);
  return {
    url: need("API_URL"),
    dbUrl: need("DB_URL"),
    mailUrl: need("MAILPIT_URL"),
    publishableKey: need("PUBLISHABLE_KEY"),
    secretKey: need("SECRET_KEY"),
  };
}
function fail(key: string): never {
  throw new Error(`Local Supabase is not running (${key} missing). Run: npm run db:start`);
}

export const stack = readStack();
const auth = { persistSession: false, autoRefreshToken: false };

export const anonClient = () => createClient<Database>(stack.url, stack.publishableKey, { auth });
export const adminClient = () => createClient<Database>(stack.url, stack.secretKey, { auth });

export const PASSWORD = "correct-horse-battery";
export const uniqueEmail = (label: string) => `${label}-${crypto.randomUUID()}@example.test`;

export async function createUser(label: string) {
  const email = uniqueEmail(label);
  const { data, error } = await adminClient().auth.admin.createUser({
    email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: `${label} Tester` },
  });
  if (error) throw error;
  // On an empty database the first account becomes the owner; tests need ordinary users.
  await adminClient().from("app_admins").delete().eq("user_id", data.user.id);
  const client = anonClient();
  const signIn = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, email, client };
}

export const deleteUser = (id: string) => adminClient().auth.admin.deleteUser(id);
