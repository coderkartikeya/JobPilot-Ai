import "server-only";
import { cache } from "react";
import { CURRENCIES } from "@/constants/profile";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { ProfileFormValues, ProfileInput } from "@/lib/validation/profile";

export type LoadedProfile = {
  values: ProfileFormValues;
  onboarded: boolean;
  /** Skills found in the shared taxonomy, so aliases can be matched against jobs. */
  recognizedSkills: string[];
};

const text = (value: number | null) => (value === null ? "" : String(value));

export const getProfile = cache(async (): Promise<LoadedProfile> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*, user_preferences(*), education(*), user_skills(name, skill_id, created_at)")
    .eq("id", user.id)
    .order("position", { referencedTable: "education" })
    .order("created_at", { referencedTable: "user_skills" })
    .single();
  if (error) throw new Error("Could not load your profile", { cause: error });

  const prefs = data.user_preferences;
  if (!prefs) throw new Error("Your profile has no preferences record");

  return {
    onboarded: data.onboarded_at !== null,
    recognizedSkills: data.user_skills.filter((s) => s.skill_id).map((s) => s.name),
    values: {
      fullName: data.full_name,
      contactEmail: data.contact_email || user.email,
      phone: data.phone ?? "",
      jobTitle: data.job_title,
      yearsExperience: String(data.years_experience),
      noticePeriodDays: text(data.notice_period_days),
      jobTitles: prefs.job_titles,
      locations: prefs.locations,
      industries: prefs.industries,
      workModes: prefs.work_modes,
      employmentTypes: prefs.employment_types,
      salaryMin: text(prefs.salary_min),
      salaryCurrency: CURRENCIES.find((c) => c === prefs.salary_currency) ?? "USD",
      skills: data.user_skills.map((s) => s.name),
      education: data.education.map((e) => ({
        institution: e.institution,
        degree: e.degree,
        fieldOfStudy: e.field_of_study ?? "",
        graduationYear: text(e.graduation_year),
      })),
    },
  };
});

export async function saveProfile(input: ProfileInput): Promise<void> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_profile", { payload: input });
  if (error) throw new Error("Could not save your profile", { cause: error });
}

export async function listSkillNames(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("skills").select("name").order("name");
  if (error) throw new Error("Could not load skills", { cause: error });
  return data.map((skill) => skill.name);
}
