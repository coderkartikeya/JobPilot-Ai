import { z } from "zod";
import type { JobSourceAdapter, Salary } from "../types";
import { fetchJson } from "./http";

const API = "https://api.ashbyhq.com/posting-api/job-board";

const componentSchema = z.object({
  compensationType: z.string(),
  interval: z.string().nullish(),
  currencyCode: z.string().nullish(),
  minValue: z.number().nullish(),
  maxValue: z.number().nullish(),
});
const jobSchema = z.object({
  id: z.string(),
  title: z.string(),
  isListed: z.boolean().default(true),
  location: z.string().nullish(),
  secondaryLocations: z.array(z.object({ location: z.string() })).nullish(),
  address: z.object({ postalAddress: z.object({ addressCountry: z.string().nullish() }).nullish() }).nullish(),
  isRemote: z.boolean().nullish(),
  workplaceType: z.string().nullish(),
  employmentType: z.string().nullish(),
  publishedAt: z.string().nullish(),
  jobUrl: z.string(),
  descriptionHtml: z.string().nullish(),
  compensation: z.object({ summaryComponents: z.array(componentSchema).nullish() }).nullish(),
});

const PERIODS: Record<string, Salary["salary_period"]> = {
  "1 YEAR": "year", "1 MONTH": "month", "1 WEEK": "week", "1 DAY": "day", "1 HOUR": "hour",
};

/** Docs: https://developers.ashbyhq.com/docs/public-job-posting-api */
export const ashby: JobSourceAdapter = {
  kind: "ashby",
  async fetchJobs(board, etag) {
    const result = await fetchJson(`${API}/${encodeURIComponent(board)}?includeCompensation=true`, etag);
    if (result.status === "unchanged") return result;
    return { status: "ok", jobs: z.object({ jobs: z.array(z.unknown()) }).parse(result.body).jobs, etag: result.etag };
  },
  normalizeJob(raw) {
    const job = jobSchema.parse(raw);
    if (!job.isListed) return null;
    const pay = job.compensation?.summaryComponents?.find((c) => c.compensationType === "Salary");
    const period = PERIODS[pay?.interval ?? ""];
    return {
      externalId: job.id,
      title: job.title,
      html: job.descriptionHtml ?? "",
      location: [job.location, ...(job.secondaryLocations ?? []).map((l) => l.location)].filter(Boolean).join("; ") || null,
      countryHint: job.address?.postalAddress?.addressCountry,
      workModeHint: job.workplaceType ?? (job.isRemote ? "Remote" : null),
      employmentTypeHint: job.employmentType,
      salary:
        pay?.currencyCode && period
          ? { salary_min: pay.minValue ?? null, salary_max: pay.maxValue ?? null, salary_currency: pay.currencyCode, salary_period: period }
          : null,
      postedAt: job.publishedAt ?? null,
      applicationUrl: job.jobUrl,
    };
  },
  async checkBoard(board) {
    await fetchJson(`${API}/${encodeURIComponent(board)}`);
    return { name: null };
  },
};
