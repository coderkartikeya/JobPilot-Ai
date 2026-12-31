import { z } from "zod";

// NEXT_PUBLIC_* values are inlined at build time, so each must be referenced literally.
const schema = z.object({
  supabaseUrl: z.url("NEXT_PUBLIC_SUPABASE_URL must be a URL"),
  supabaseKey: z.string().min(1, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required"),
});

let cached: z.infer<typeof schema> | undefined;

/** Validated lazily so a build without credentials still succeeds. */
export function publicEnv() {
  if (cached) return cached;
  const result = schema.safeParse({
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!result.success) {
    throw new Error(`Supabase is not configured. See .env.example.\n${z.prettifyError(result.error)}`);
  }
  return (cached = result.data);
}

/**
 * Origin used in auth emails and OAuth redirects. Deliberately not read from the
 * Host header, which a caller controls.
 */
export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const vercelHost =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_URL;
  return vercelHost ? `https://${vercelHost}` : "http://localhost:3000";
}
