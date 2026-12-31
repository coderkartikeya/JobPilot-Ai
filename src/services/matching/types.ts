import { z } from "zod";
import type { EmploymentType, WorkMode } from "../jobs/types";

export const PART_KEYS = ["skills", "experience", "responsibilities", "projects", "location"] as const;
export type PartKey = (typeof PART_KEYS)[number];
export type Weights = Record<PartKey, number>;

export const PART_LABELS: Record<PartKey, string> = {
  skills: "Technical skills",
  experience: "Experience",
  responsibilities: "Role and responsibilities",
  projects: "Projects",
  location: "Location and work preferences",
};

/** What scoring knows about a person. Skills use taxonomy names where there is one. */
export type MatchProfile = {
  skills: string[];
  years: number;
  jobTitle: string;
  targetTitles: string[];
  locations: string[];
  workModes: WorkMode[];
  employmentTypes: EmploymentType[];
  salaryMin: number | null;
  salaryCurrency: string;
  weights: Weights;
  /** From the latest master resume, if there is one. */
  resume: { versionId: string; skills: string[]; projectSkills: string[]; projects: number; experience: string } | null;
};

/** Null means the posting didn't say. */
export type MatchJob = {
  title: string;
  location: string | null;
  country: string | null;
  work_mode: WorkMode | null;
  employment_type: EmploymentType | null;
  experience_min_years: number | null;
  experience_max_years: number | null;
  required_skills: string[];
  preferred_skills: string[];
  salary_currency: string | null;
  salary_annual_max: number | null;
};

/** One part of the score. `value` is 0 to 1, or null when there isn't enough information. */
export type Part = {
  value: number | null;
  detail: string;
  strengths?: string[];
  weaknesses?: string[];
  suggestions?: string[];
  /** Below 1 when there is little to go on, so the part counts for less. */
  confidence?: number;
};

export const matchReportSchema = z.object({
  score: z.number().int().min(0).max(100).nullable(),
  recommendation: z.string(),
  parts: z.array(
    z.object({
      key: z.enum(PART_KEYS),
      score: z.number().int().min(0).max(100).nullable(),
      /** Percentage of this score the part decided, after unknown parts were left out. */
      share: z.number().int().min(0).max(100),
      detail: z.string(),
    }),
  ),
  matchedSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  matchedPreferred: z.array(z.string()),
  missingPreferred: z.array(z.string()),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  suggestions: z.array(z.string()),
  /** Why the score was held below what the parts add up to, if it was. */
  limit: z.string().nullable(),
  semantic: z.boolean(),
});
export type MatchReport = z.infer<typeof matchReportSchema>;
export type ScoredJob = { report: MatchReport; recommended: boolean };
