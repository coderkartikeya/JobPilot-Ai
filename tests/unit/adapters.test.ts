import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ADAPTERS } from "@/services/jobs/adapters";
import { parseBoardUrl } from "@/services/jobs/adapters/board-url";
import { fetchJson } from "@/services/jobs/adapters/http";
import { normalize } from "@/services/jobs/normalization/normalize";
import { buildSkillMatchers } from "@/services/jobs/normalization/skills";
import { normalizedJobSchema, type BoardKind } from "@/services/jobs/types";

// Real postings captured from the public APIs on 2026-12-31.
const fixture = (kind: BoardKind) => {
  const body = JSON.parse(readFileSync(new URL(`../fixtures/${kind}.json`, import.meta.url), "utf8"));
  return (Array.isArray(body) ? body : body.jobs) as unknown[];
};
const matchers = buildSkillMatchers(
  ["AWS", "Python", "SQL", "Java", "C++", "Rust", "Terraform", "Figma"].map((name) => ({ name, aliases: [] })),
);
const read = (kind: BoardKind, index: number, company: string) =>
  normalizedJobSchema.parse(normalize(ADAPTERS[kind].normalizeJob(fixture(kind)[index])!, { company, matchers }));

const reply = (body: unknown, init: ResponseInit = {}) => new Response(init.status === 304 ? null : JSON.stringify(body), init);
const mockFetch = (...replies: (() => Response | Promise<Response>)[]) => {
  const mock = vi.fn();
  replies.forEach((next) => mock.mockImplementationOnce(next));
  vi.stubGlobal("fetch", mock);
  return mock;
};
afterEach(() => vi.unstubAllGlobals());

describe("real postings", () => {
  it("reads Greenhouse", () => {
    expect(read("greenhouse", 0, "Figma")).toMatchObject({
      title: "AI Engineer", country: "US", experience_min_years: 5, required_skills: ["Python", "SQL"],
      salary_currency: "USD", salary_period: "year",
    });
  });
  it("uses Greenhouse offices when the location is only a work mode", () => {
    const job = read("greenhouse", 1, "Cloudflare");
    expect(job.work_mode).toBe("hybrid");
    expect(job.location).not.toMatch(/hybrid/i);
    expect(job.country).not.toBeNull();
  });
  it("reads Lever", () => {
    expect(read("lever", 0, "Palantir")).toMatchObject({
      country: "US", work_mode: "onsite", employment_type: "full_time", salary_min: 135000, salary_max: 200000,
      required_skills: ["C++", "Java", "Python", "Rust"],
    });
  });
  it("reads Ashby", () => {
    expect(read("ashby", 0, "Ramp")).toMatchObject({
      work_mode: "hybrid", employment_type: "full_time", experience_min_years: 5, salary_min: 211400, salary_currency: "USD",
      required_skills: ["AWS", "Terraform"], preferred_skills: ["Python"],
    });
  });
  it("leaves no markup in descriptions", () => {
    for (const job of [read("greenhouse", 0, "x"), read("lever", 0, "x"), read("ashby", 0, "x")]) {
      expect(job.description.length).toBeGreaterThan(500);
      expect(job.description).not.toMatch(/<\/?[a-z]+|&(?:amp|nbsp|lt);/i);
    }
  });
});

describe("fetching", () => {
  it("retries server errors, then succeeds", async () => {
    const mock = mockFetch(() => reply({}, { status: 503, headers: { "retry-after": "0" } }), () => reply({ ok: 1 }, { headers: { etag: "a" } }));
    expect(await fetchJson("https://retry.test/")).toEqual({ status: "ok", body: { ok: 1 }, etag: "a" });
    expect(mock).toHaveBeenCalledTimes(2);
  });
  it("does not retry a missing board", async () => {
    const mock = mockFetch(() => reply({}, { status: 404 }));
    await expect(fetchJson("https://missing.test/")).rejects.toThrow("doesn't exist");
    expect(mock).toHaveBeenCalledTimes(1);
  });
  it("sends the etag and reports an unchanged board", async () => {
    const mock = mockFetch(() => reply(null, { status: 304 }));
    expect(await ADAPTERS.ashby.fetchJobs("acme", "tag")).toEqual({ status: "unchanged" });
    expect(mock.mock.calls[0]![1].headers["If-None-Match"]).toBe("tag");
  });
  it("pages through Lever and drops repeats", async () => {
    const page = (from: number, count: number) => () => reply(Array.from({ length: count }, (_, i) => ({ id: String(from + i) })));
    mockFetch(page(0, 100), page(99, 100), page(199, 3));
    const result = await ADAPTERS.lever.fetchJobs("acme", null);
    expect(result.status === "ok" && result.jobs.length).toBe(202);
  });
  it("fails the whole fetch when a later page fails", async () => {
    mockFetch(() => reply(Array.from({ length: 100 }, (_, i) => ({ id: String(i) }))), () => reply({}, { status: 400 }));
    await expect(ADAPTERS.lever.fetchJobs("acme", null)).rejects.toThrow("400");
  });
});

describe("parseBoardUrl", () => {
  it.each([
    ["https://jobs.lever.co/Palantir/abc-123", "lever", "palantir"],
    ["boards.greenhouse.io/stripe", "greenhouse", "stripe"],
    ["https://job-boards.greenhouse.io/figma/jobs/1?gh_src=x", "greenhouse", "figma"],
    ["https://boards.greenhouse.io/embed/job_board?for=acme", "greenhouse", "acme"],
    ["https://jobs.ashbyhq.com/Sarvam%20AI", "ashby", "Sarvam AI"],
    ["https://boards-api.greenhouse.io/v1/boards/stripe/jobs", "greenhouse", "stripe"],
  ])("%s", (url, kind, identifier) => expect(parseBoardUrl(url)).toEqual({ kind, identifier }));
  it.each(["", "acme", "https://linkedin.com/jobs/1", "https://jobs.lever.co/", "https://jobs.lever.co.evil.com/a", "https://jobs.lever.co/..%2f..", "https://jobs.lever.co/%"])(
    "rejects %j", (url) => expect(parseBoardUrl(url)).toBeNull(),
  );
});
