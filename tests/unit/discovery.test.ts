import { describe, expect, it } from "vitest";
import { toTsQuery } from "@/services/jobs/discovery/search-query";
import { formatSalary, timeAgo } from "@/lib/format";
import { filtersToQuery, parseFilters } from "@/services/jobs/discovery/filters";

describe("toTsQuery", () => {
  it("treats spellings of the same role alike", () => {
    const expected = "((('full' <-> 'stack') | ('fullstack')) & (('developer') | ('engineer') | ('dev') | ('programmer')))".slice(1, -1);
    for (const text of ["FullStack Developer", "full stack developer", "Full-Stack Developer"]) expect(toTsQuery(text)).toBe(expected);
  });
  it("supports titles only, phrases and exclusions", () => {
    expect(toTsQuery('"react native" -manager', true)).toBe("(('react':A <-> 'native':A)) & !(('manager':A))");
  });
  it("drops characters with meaning in a tsquery", () => {
    expect(toTsQuery("o'brien & | ! <-> (:*")).toBe("(('o')) & (('brien'))");
    expect(toTsQuery("C++ node.js ...")).toBe("(('c++')) & (('node.js'))");
    expect(toTsQuery(" -\"\" & ")).toBeNull();
  });
});

describe("filters", () => {
  it("ignores invalid values instead of failing", () => {
    expect(parseFilters({ view: "x", page: "-3", years: "abc", work: ["remote", "moon"], currency: "XXX", source: "monster", sort: "1" }))
      .toMatchObject({ view: "all", page: 1, years: null, work: ["remote"], currency: null, source: null, sort: "newest" });
  });
  it("treats blank inputs as unset, but keeps zero", () => {
    expect(parseFilters({ years: "", salary: "" })).toMatchObject({ years: null, salary: null });
    expect(parseFilters({ years: "0" }).years).toBe(0);
  });
  it("round-trips through the URL and omits defaults", () => {
    const filters = parseFilters({ q: "full stack", skills: "React, C++", work: "remote", type: ["internship", "full_time"], years: "0", strict: "1", page: "3" });
    const query = filtersToQuery(filters);
    const params = new URLSearchParams(query);
    const back = Object.fromEntries([...new Set(params.keys())].map((k) => [k, params.getAll(k).length > 1 ? params.getAll(k) : params.get(k)!]));
    expect(parseFilters(back)).toEqual(filters);
    expect(filtersToQuery(parseFilters({}))).toBe("");
  });
});

describe("formatting", () => {
  const pay = (min: number | null, max: number | null, currency: string | null, period: string | null = "year") =>
    formatSalary({ salary_min: min, salary_max: max, salary_currency: currency, salary_period: period });
  it("shows salaries plainly", () => {
    expect(pay(1800000, 2400000, "INR")).toBe("₹18,00,000 – ₹24,00,000 a year");
    expect(pay(55, 55, "USD", "hour")).toBe("$55 an hour");
    expect(pay(90000, null, "USD")).toBe("From $90,000 a year");
    expect(pay(null, null, "USD")).toBeNull();
  });
  it("shows relative dates", () => {
    const now = Date.parse("2026-12-31T12:00:00Z");
    expect(timeAgo("2026-12-30T11:00:00Z", now)).toBe("yesterday");
    expect(timeAgo("2026-12-31T09:00:00Z", now)).toBe("3 hours ago");
    expect(timeAgo("2026-06-30T12:00:00Z", now)).toBe("6 months ago");
  });
});
