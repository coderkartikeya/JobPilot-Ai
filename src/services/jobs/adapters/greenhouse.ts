import { decode } from "html-entities";
import { z } from "zod";
import type { JobSourceAdapter } from "../types";
import { fetchJson } from "./http";

const API = "https://boards-api.greenhouse.io/v1/boards";

const listSchema = z.object({ jobs: z.array(z.unknown()) });
const jobSchema = z.object({
  id: z.number(),
  title: z.string(),
  absolute_url: z.string(),
  content: z.string().default(""),
  location: z.object({ name: z.string().nullable() }).nullish(),
  offices: z.array(z.object({ name: z.string().nullish() })).nullish(),
  first_published: z.string().nullish(),
  updated_at: z.string().nullish(),
  application_deadline: z.string().nullish(),
  pay_input_ranges: z
    .array(z.object({ min_cents: z.number().nullable(), max_cents: z.number().nullable(), currency_type: z.string(), title: z.string().nullish() }))
    .nullish(),
});

/** Some companies put "Hybrid" or "N/A" in the location field and the place in offices. */
const NOT_A_PLACE = /^(?:\s|;|hybrid|in-office|on-?site|remote|distributed|location|n\/?a)*$/i;

/** Docs: https://developers.greenhouse.io/job-board.html */
export const greenhouse: JobSourceAdapter = {
  kind: "greenhouse",
  async fetchJobs(board, etag) {
    // This endpoint returns the whole board; it has no paging.
    const result = await fetchJson(`${API}/${encodeURIComponent(board)}/jobs?content=true&pay_transparency=true`, etag);
    if (result.status === "unchanged") return result;
    return { status: "ok", jobs: listSchema.parse(result.body).jobs, etag: result.etag };
  },
  normalizeJob(raw) {
    const job = jobSchema.parse(raw);
    const stated = job.location?.name ?? "";
    const offices = (job.offices ?? []).map((office) => office.name).filter(Boolean).join("; ");
    const range = job.pay_input_ranges?.find((r) => r.min_cents !== null && r.max_cents !== null);
    return {
      externalId: String(job.id),
      title: job.title,
      // Greenhouse escapes its HTML.
      html: decode(job.content),
      location: (NOT_A_PLACE.test(stated) && offices) || stated || null,
      workModeHint: NOT_A_PLACE.test(stated) ? stated.split(";")[0]!.replace(/in-office/i, "onsite") : null,
      salary: range && {
        salary_min: range.min_cents! / 100,
        salary_max: range.max_cents! / 100,
        salary_currency: range.currency_type,
        salary_period: /hour/i.test(range.title ?? "") || range.max_cents! < 100_000 ? "hour" : "year",
      },
      postedAt: job.first_published ?? job.updated_at ?? null,
      deadline: job.application_deadline,
      applicationUrl: job.absolute_url,
    };
  },
  async checkBoard(board) {
    const result = await fetchJson(`${API}/${encodeURIComponent(board)}`);
    if (result.status === "unchanged") return { name: null };
    return { name: z.object({ name: z.string() }).parse(result.body).name.trim() };
  },
};
