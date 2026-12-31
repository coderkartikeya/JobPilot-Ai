import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { SCORER_VERSION } from "./score";
import type { MatchProfile } from "./types";

export type Db = SupabaseClient<Database>;

export async function loadMatchProfile(db: Db, userId: string): Promise<{ profile: MatchProfile; hash: string }> {
  const { data, error } = await db
    .from("profiles").select("job_title, years_experience, user_preferences(*), user_skills(name, skills(name))")
    .eq("id", userId).single();
  if (error || !data.user_preferences) throw new Error("Could not load the profile for matching", { cause: error });
  const prefs = data.user_preferences;
  const profile: MatchProfile = {
    skills: [...new Set(data.user_skills.map((skill) => skill.skills?.name ?? skill.name))].sort(),
    years: data.years_experience,
    jobTitle: data.job_title,
    targetTitles: prefs.job_titles,
    locations: prefs.locations,
    workModes: prefs.work_modes,
    employmentTypes: prefs.employment_types,
    salaryMin: prefs.salary_min,
    salaryCurrency: prefs.salary_currency,
    weights: {
      skills: prefs.weight_skills,
      experience: prefs.weight_experience,
      responsibilities: prefs.weight_responsibilities,
      projects: prefs.weight_projects,
      location: prefs.weight_location,
    },
  };
  return { profile, hash: createHash("sha256").update(JSON.stringify([SCORER_VERSION, profile])).digest("hex").slice(0, 32) };
}

/** Readable on purpose: it shows which input changed, and freshness is a prefix check. */
export const inputHash = (profileHash: string, contentHash: string, model: string | null) =>
  `${profileHash}:${contentHash}:${model ?? "none"}`;
export const isCurrent = (stored: string, profileHash: string, contentHash: string) =>
  stored.startsWith(`${profileHash}:${contentHash}:`);
