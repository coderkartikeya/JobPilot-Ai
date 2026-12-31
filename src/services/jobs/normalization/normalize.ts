import { createHash } from "node:crypto";
import type { NormalizedJob, RawJobFields } from "../types";
import { NO_SALARY, parseEmploymentType, parseExperience, parseSalary } from "./details";
import { parseCountry, parseWorkMode } from "./location";
import { extractSkills, type buildSkillMatchers } from "./skills";
import { htmlToText, splitSections } from "./text";

/** Raise this when parsing rules change: every job is then re-read on the next sync. */
export const NORMALIZER_VERSION = 3;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const simplify = (value: string) => value.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, " ").trim();

export const dedupeKey = (company: string, title: string, location: string | null) =>
  sha256([company, title, location ?? ""].map(simplify).join("|"));

function toIso(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

type Context = { company: string; matchers: ReturnType<typeof buildSkillMatchers> };

export function normalize(raw: RawJobFields, { company, matchers }: Context): NormalizedJob {
  const title = raw.title.replace(/\s+/g, " ").trim();
  const location = raw.location?.replace(/\s+/g, " ").trim() || null;
  const description = raw.text?.trim() ?? htmlToText(raw.html);
  const lines = splitSections(description);
  const country = parseCountry(location, raw.countryHint);
  // A company's own product is in all its postings, whatever the role needs.
  const skills = extractSkills(title, lines, matchers.filter(({ name }) => simplify(name) !== simplify(company)));

  const job = {
    external_job_id: raw.externalId,
    title,
    company,
    company_logo: null,
    description,
    location,
    country,
    employment_type: parseEmploymentType(raw.employmentTypeHint, title),
    work_mode: parseWorkMode(raw.workModeHint, title, location),
    ...parseExperience(lines),
    required_skills: skills.required,
    preferred_skills: skills.preferred,
    ...(raw.salary ?? (country ? parseSalary(description, country) : NO_SALARY)),
    posted_at: toIso(raw.postedAt),
    deadline: toIso(raw.deadline),
    application_url: raw.applicationUrl,
    dedupe_key: dedupeKey(company, title, location),
  };
  return { ...job, content_hash: sha256(JSON.stringify([NORMALIZER_VERSION, job])) };
}
