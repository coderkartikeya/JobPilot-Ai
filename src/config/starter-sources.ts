import type { BoardRef } from "@/services/jobs/adapters/board-url";

/** Boards confirmed to respond on 2026-12-31. A mix of Indian and global engineering employers. */
export const STARTER_SOURCES: (BoardRef & { name: string })[] = [
  { kind: "greenhouse", identifier: "groww", name: "Groww" },
  { kind: "lever", identifier: "cred", name: "CRED" },
  { kind: "lever", identifier: "meesho", name: "Meesho" },
  { kind: "lever", identifier: "paytm", name: "Paytm" },
  { kind: "lever", identifier: "zeta", name: "Zeta" },
  { kind: "ashby", identifier: "sarvam", name: "Sarvam AI" },
  { kind: "greenhouse", identifier: "stripe", name: "Stripe" },
  { kind: "greenhouse", identifier: "cloudflare", name: "Cloudflare" },
  { kind: "greenhouse", identifier: "databricks", name: "Databricks" },
  { kind: "greenhouse", identifier: "mongodb", name: "MongoDB" },
  { kind: "greenhouse", identifier: "gitlab", name: "GitLab" },
  { kind: "greenhouse", identifier: "figma", name: "Figma" },
  { kind: "greenhouse", identifier: "vercel", name: "Vercel" },
  { kind: "lever", identifier: "palantir", name: "Palantir" },
  { kind: "ashby", identifier: "supabase", name: "Supabase" },
  { kind: "ashby", identifier: "posthog", name: "PostHog" },
  { kind: "ashby", identifier: "linear", name: "Linear" },
  { kind: "ashby", identifier: "notion", name: "Notion" },
  { kind: "ashby", identifier: "ramp", name: "Ramp" },
  { kind: "ashby", identifier: "replit", name: "Replit" },
];
