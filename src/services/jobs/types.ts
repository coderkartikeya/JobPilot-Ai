import { z } from "zod";
import { EMPLOYMENT_TYPES, WORK_MODES } from "@/constants/profile";
import type { Database } from "@/types/database";

export type SourceKind = Database["public"]["Enums"]["job_source_kind"];
export const BOARD_KINDS = ["greenhouse", "lever", "ashby"] as const;
export type BoardKind = (typeof BOARD_KINDS)[number];
export type WorkMode = Database["public"]["Enums"]["work_mode"];
export type EmploymentType = Database["public"]["Enums"]["employment_type"];

const isoDate = z.iso.datetime({ offset: true }).nullable();
const years = z.number().min(0).max(60).nullable();

/** The one shape every source maps to. Field names match the `jobs` table. */
export const normalizedJobSchema = z
  .object({
    external_job_id: z.string().min(1).max(200),
    title: z.string().min(1).max(300),
    company: z.string().min(1).max(200),
    company_logo: z.url().nullable(),
    description: z.string().max(200_000),
    location: z.string().max(500).nullable(),
    country: z.string().length(2).nullable(),
    employment_type: z.enum(EMPLOYMENT_TYPES.map((t) => t.value)).nullable(),
    work_mode: z.enum(WORK_MODES.map((m) => m.value)).nullable(),
    experience_min_years: years,
    experience_max_years: years,
    experience_required: z.string().max(300).nullable(),
    required_skills: z.array(z.string()).max(100),
    preferred_skills: z.array(z.string()).max(100),
    salary_min: z.number().nonnegative().nullable(),
    salary_max: z.number().nonnegative().nullable(),
    salary_currency: z.string().regex(/^[A-Z]{3}$/).nullable(),
    salary_period: z.enum(["year", "month", "week", "day", "hour"]).nullable(),
    posted_at: isoDate,
    deadline: isoDate,
    application_url: z.url({ protocol: /^https?$/ }),
    dedupe_key: z.string().length(64),
    content_hash: z.string().length(64),
  })
  .refine((job) => job.salary_min === null || job.salary_max === null || job.salary_min <= job.salary_max, {
    path: ["salary_min"],
    message: "Minimum salary is above the maximum",
  });
export type NormalizedJob = z.infer<typeof normalizedJobSchema>;
export type Salary = Pick<NormalizedJob, "salary_min" | "salary_max" | "salary_currency" | "salary_period">;

/** What an adapter knows from the source; the shared normalizer fills in the rest. */
export type RawJobFields = {
  externalId: string;
  title: string;
  html: string;
  /** Used instead of `html` for descriptions a person pasted in. */
  text?: string;
  location: string | null;
  countryHint?: string | null;
  workModeHint?: string | null;
  employmentTypeHint?: string | null;
  salary?: Salary | null;
  postedAt: string | number | null;
  deadline?: string | null;
  applicationUrl: string;
};

export type FetchResult =
  | { status: "unchanged" }
  | { status: "ok"; jobs: unknown[]; etag: string | null };

export interface JobSourceAdapter {
  kind: BoardKind;
  /** Returns every open posting. Throws rather than returning a partial list. */
  fetchJobs(board: string, etag: string | null): Promise<FetchResult>;
  /** Throws on an unexpected shape; the pipeline counts that posting as rejected. */
  normalizeJob(raw: unknown): RawJobFields | null;
  /** Checks that the board exists and returns its display name when the API has one. */
  checkBoard(board: string): Promise<{ name: string | null }>;
}
