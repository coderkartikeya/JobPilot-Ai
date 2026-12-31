/** Embeds new jobs and rescores every profile without Inngest. Run with: npm run jobs:match */
import { createAdminClient } from "@/lib/supabase/admin";
import { matchAll } from "@/services/matching/match-all";

void matchAll(createAdminClient(), console.log).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
