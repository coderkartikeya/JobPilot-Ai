import { z } from "zod";
import { CURRENCIES, EMPLOYMENT_TYPES, WORK_MODES } from "@/constants/profile";
import { BOARD_KINDS } from "../types";

export const VIEWS = [
  { value: "all", label: "All jobs" },
  { value: "latest", label: "New this week" },
  { value: "closing", label: "Closing soon" },
] as const;
export const SOURCES = [...BOARD_KINDS, "manual"] as const;
export const PAGE_SIZE = 20;

const list = (value: unknown) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const text = z.string().trim().max(200).catch("");
const optionalNumber = (max: number) => z.coerce.number().int().min(0).max(max).nullable().catch(null);
const blankToNull = (value: unknown) => (value === "" || value === undefined ? null : value);
const choices = <T extends string>(options: readonly { value: T }[]) => {
  const allowed = new Set<string>(options.map((option) => option.value));
  return z.preprocess((value) => list(value).filter((item) => allowed.has(String(item))), z.array(z.custom<T>()));
};

/** Reads filters from the URL. Bad values are ignored rather than rejected: people edit URLs. */
const schema = z.object({
  view: z.enum(["all", "latest", "closing"]).catch("all"),
  q: text,
  /** Look for `q` in job titles only. */
  titles: z.preprocess((value) => value === "1", z.boolean()),
  company: text,
  location: text,
  skills: z.preprocess(
    (value) => list(value).flatMap((item) => String(item).split(",")).map((item) => item.trim()).filter(Boolean).slice(0, 10),
    z.array(z.string()),
  ),
  work: choices(WORK_MODES),
  type: choices(EMPLOYMENT_TYPES),
  years: z.preprocess(blankToNull, optionalNumber(60)),
  salary: z.preprocess(blankToNull, optionalNumber(2_000_000_000)),
  currency: z.enum(CURRENCIES).nullable().catch(null),
  days: z.preprocess(blankToNull, optionalNumber(365)),
  source: z.enum(SOURCES).nullable().catch(null),
  sort: z.enum(["newest", "match", "salary"]).catch("newest"),
  /** Hide jobs that don't state something being filtered on. */
  strict: z.preprocess((value) => value === "1", z.boolean()),
  page: z.coerce.number().int().min(1).max(5000).catch(1),
});
export type JobFilters = z.infer<typeof schema>;
export type SearchParams = Record<string, string | string[] | undefined>;

export const parseFilters = (params: SearchParams): JobFilters => schema.parse(params);

/** The inverse, leaving out defaults so URLs stay short. */
export function filtersToQuery(filters: Partial<JobFilters>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === "" || value === false) continue;
    if ((key === "page" && value === 1) || (key === "sort" && value === "newest") || (key === "view" && value === "all")) continue;
    if (key === "skills") {
      if (filters.skills!.length) query.set(key, filters.skills!.join(","));
    } else if (Array.isArray(value)) value.forEach((item) => query.append(key, item));
    else query.set(key, value === true ? "1" : String(value));
  }
  const result = query.toString();
  return result ? `?${result}` : "";
}

export const activeFilterCount = (f: JobFilters) =>
  [f.company, f.location, f.skills.length, f.work.length, f.type.length, f.years !== null, f.salary !== null, f.days !== null, f.source]
    .filter(Boolean).length;
