import { z } from "zod";
import type { JobSourceAdapter } from "../types";
import { fetchJson, SourceError } from "./http";

const API = "https://api.lever.co/v0/postings";
const PAGE_SIZE = 100;
const MAX_PAGES = 50;

const listSchema = z.array(z.unknown());
const jobSchema = z.object({
  id: z.string(),
  text: z.string(),
  hostedUrl: z.string(),
  description: z.string().default(""),
  additional: z.string().default(""),
  lists: z.array(z.object({ text: z.string(), content: z.string() })).default([]),
  categories: z
    .object({ location: z.string().nullish(), commitment: z.string().nullish(), allLocations: z.array(z.string()).nullish() })
    .default({}),
  country: z.string().nullish(),
  workplaceType: z.string().nullish(),
  createdAt: z.number().nullish(),
  salaryRange: z
    .object({ min: z.number().nullish(), max: z.number().nullish(), currency: z.string().nullish(), interval: z.string().nullish() })
    .nullish(),
});

const PERIODS = [[/year/, "year"], [/month/, "month"], [/week/, "week"], [/dai|day/, "day"], [/hour/, "hour"]] as const;

/** Docs: https://github.com/lever/postings-api */
export const lever: JobSourceAdapter = {
  kind: "lever",
  async fetchJobs(board) {
    const jobs = new Map<string, unknown>();
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = `${API}/${encodeURIComponent(board)}?mode=json&limit=${PAGE_SIZE}&skip=${page * PAGE_SIZE}`;
      const result = await fetchJson(url);
      const items = result.status === "ok" ? listSchema.parse(result.body) : [];
      // Keyed by id: a posting added mid-crawl shifts pages and repeats one.
      for (const item of items) jobs.set(z.object({ id: z.string() }).parse(item).id, item);
      if (items.length < PAGE_SIZE) return { status: "ok", jobs: [...jobs.values()], etag: null };
    }
    throw new SourceError(`This board has more than ${PAGE_SIZE * MAX_PAGES} postings`);
  },
  normalizeJob(raw) {
    const job = jobSchema.parse(raw);
    const range = job.salaryRange;
    const period = PERIODS.find(([pattern]) => pattern.test(range?.interval ?? ""))?.[1];
    return {
      externalId: job.id,
      title: job.text,
      html: [job.description, ...job.lists.map((l) => `<h3>${l.text}</h3><ul>${l.content}</ul>`), job.additional].join("\n"),
      location: job.categories.allLocations?.join("; ") || job.categories.location || null,
      countryHint: job.country,
      workModeHint: job.workplaceType,
      employmentTypeHint: job.categories.commitment,
      salary:
        range?.currency && period
          ? { salary_min: range.min ?? null, salary_max: range.max ?? null, salary_currency: range.currency, salary_period: period }
          : null,
      postedAt: job.createdAt ?? null,
      applicationUrl: job.hostedUrl,
    };
  },
  async checkBoard(board) {
    await fetchJson(`${API}/${encodeURIComponent(board)}?mode=json&limit=1`);
    return { name: null };
  },
};
