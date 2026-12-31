import type { ProfileFormValues } from "@/lib/validation/profile";

type Check = { label: string; done: (profile: ProfileFormValues) => boolean };

const CHECKS: Check[] = [
  { label: "Current job title", done: (p) => p.jobTitle !== "" },
  { label: "Preferred job titles", done: (p) => p.jobTitles.length > 0 },
  { label: "Preferred locations", done: (p) => p.locations.length > 0 },
  { label: "Technical skills", done: (p) => p.skills.length > 0 },
  { label: "Education", done: (p) => p.education.length > 0 },
  { label: "Expected salary", done: (p) => p.salaryMin !== "" },
  { label: "Notice period", done: (p) => p.noticePeriodDays !== "" },
  { label: "Preferred industries", done: (p) => p.industries.length > 0 },
];

export function profileCompleteness(profile: ProfileFormValues) {
  const missing = CHECKS.filter((check) => !check.done(profile)).map((check) => check.label);
  return { percent: Math.round(((CHECKS.length - missing.length) / CHECKS.length) * 100), missing };
}
