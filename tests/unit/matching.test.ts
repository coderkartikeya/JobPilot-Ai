import { describe, expect, it } from "vitest";
import { weightsSchema } from "@/lib/validation/matching";
import { inputHash, isCurrent } from "@/services/matching/profile";
import { scoreExperience, scorePreferences } from "@/services/matching/parts";
import { scoreRole } from "@/services/matching/role";
import { DIFFERENT_ROLE_LIMIT, scoreJob, THIN_LIMIT } from "@/services/matching/score";
import { jobText } from "@/services/matching/texts";
import { matchReportSchema, type MatchJob, type MatchProfile } from "@/services/matching/types";

const profile = (overrides: Partial<MatchProfile> = {}): MatchProfile => ({
  skills: ["React", "TypeScript", "Node.js", "SQL"], years: 3, jobTitle: "", targetTitles: ["FullStack Developer"], locations: [],
  workModes: ["remote", "hybrid", "onsite"], employmentTypes: ["full_time"], salaryMin: null, salaryCurrency: "INR",
  weights: { skills: 35, experience: 20, responsibilities: 20, projects: 15, location: 10 }, resume: null, ...overrides,
});
const job = (overrides: Partial<MatchJob> = {}): MatchJob => ({
  title: "Full Stack Engineer", location: null, country: null, work_mode: null, employment_type: null, experience_min_years: null,
  experience_max_years: null, required_skills: ["React", "TypeScript", "Node.js", "Docker"], preferred_skills: [],
  salary_currency: null, salary_annual_max: null, ...overrides,
});
const part = (report: ReturnType<typeof scoreJob>["report"], key: string) => report.parts.find((p) => p.key === key)!;

describe("scoreJob", () => {
  it("leaves unknown parts out and shares their weight", () => {
    const { report } = scoreJob(profile(), job());
    // (35 × 0.75 + 20 × 1) / 55
    expect(report.score).toBe(84);
    expect(part(report, "experience")).toMatchObject({ score: null, share: 0 });
    expect(part(report, "projects")).toMatchObject({ score: null, share: 0 });
    expect(part(report, "skills").share + part(report, "responsibilities").share).toBe(100);
    expect(report).toMatchObject({ matchedSkills: ["React", "TypeScript", "Node.js"], missingSkills: ["Docker"] });
    expect(matchReportSchema.parse(report)).toEqual(report);
  });
  it("gives no score without skills on both sides, or without a role to compare", () => {
    expect(scoreJob(profile(), job({ required_skills: [] })).report.score).toBeNull();
    expect(scoreJob(profile({ skills: [] }), job()).report.score).toBeNull();
    const odd = scoreJob(profile(), job({ title: "Neurodivergent Fellowship" }));
    expect(odd.report.score).toBeNull();
    expect(odd.recommended).toBe(false);
  });
  it("holds down a different kind of role, even when skills match", () => {
    const { report, recommended } = scoreJob(profile(), job({ title: "Account Executive", required_skills: ["SQL", "React", "TypeScript"] }));
    expect(report.score).toBe(DIFFERENT_ROLE_LIMIT);
    expect(report.limit).toContain("different kind of role");
    expect(recommended).toBe(false);
  });
  it("never calls a posting that says little a strong match", () => {
    const { report } = scoreJob(profile(), job({ required_skills: ["React"] }));
    expect(report.score).toBe(THIN_LIMIT);
    expect(report.limit).toContain("little to compare");
  });
  it("counts nice-to-have skills for a quarter of required ones", () => {
    const { report } = scoreJob(profile(), job({ required_skills: ["React", "Docker"], preferred_skills: ["SQL", "Kafka", "Go", "Rust"] }));
    expect(part(report, "skills").score).toBe(Math.round((1.25 / 3) * 100));
    expect(report).toMatchObject({ matchedPreferred: ["SQL"], missingPreferred: ["Kafka", "Go", "Rust"] });
  });
  it("follows the weights", () => {
    const only = (key: string) => ({ skills: 0, experience: 0, responsibilities: 0, projects: 0, location: 0, [key]: 100 });
    const senior = job({ experience_min_years: 6 });
    expect(scoreJob(profile({ weights: only("experience") }), senior).report.score).toBe(50);
    expect(scoreJob(profile({ weights: only("skills") }), senior).report.score).toBe(75);
    // Nothing that counts is known.
    expect(scoreJob(profile({ weights: only("experience") }), job()).report.score).toBeNull();
  });
  it("doesn't recommend a job that needs far more experience or conflicts with a preference", () => {
    expect(scoreJob(profile(), job()).recommended).toBe(true);
    expect(scoreJob(profile(), job({ experience_min_years: 10 })).recommended).toBe(false);
    expect(scoreJob(profile(), job({ employment_type: "internship" })).recommended).toBe(false);
  });
});

describe("scoreRole", () => {
  const role = (title: string, similarity: number | null = null, targets = ["FullStack Developer"]) => scoreRole(title, targets, similarity).value;
  it("understands other names for the same work", () => {
    for (const title of ["Full-Stack Engineer", "Sr. Full Stack Software Engineer, Payments", "Staff Fullstack Engineer"]) expect(role(title), title).toBe(1);
    expect(role("Software Engineer, Sales Tools")).toBe(0.8);
    expect(role("Backend Engineer", null, ["Frontend Engineer"])).toBe(0.5);
  });
  it("tells neighbouring and different work apart", () => {
    expect(role("Site Reliability Engineer")).toBe(0.45);
    for (const title of ["Sales Engineer", "Account Executive, SMB", "Technical Recruiter", "Product Manager", "Operations Manager"]) {
      expect(role(title), title).toBeLessThan(0.5);
    }
    expect(role("Recruiter")).toBe(0);
  });
  it("uses the best of several wanted titles", () => {
    expect(role("Product Manager", null, ["FullStack Developer", "Product Manager"])).toBe(1);
  });
  it("lets similarity adjust a title but not overrule a clear mismatch", () => {
    expect(role("Software Engineer", 0.55)).toBeCloseTo(0.84);
    expect(role("Software Engineer", 0.1)).toBeCloseTo(0.64);
    expect(role("Technical Recruiter", 0.9)).toBe(0);
    expect(role("Neurodivergent Fellowship", 0.55)).toBeCloseTo(1);
  });
});

describe("scoreExperience", () => {
  it("compares years, and never treats silence as a gap", () => {
    expect(scoreExperience(profile(), job({ experience_min_years: 2 })).value).toBe(1);
    expect(scoreExperience(profile(), job({ experience_min_years: 6 })).value).toBe(0.5);
    expect(scoreExperience(profile({ years: 0 }), job({ experience_min_years: 0 })).value).toBe(1);
    expect(scoreExperience(profile(), job()).value).toBeNull();
  });
  it("reads the level in a title only when no years are given, and says so", () => {
    const staff = scoreExperience(profile({ years: 1 }), job({ title: "Staff Engineer" }));
    expect(staff.value).toBe(1 / 8);
    expect(staff.detail).toContain("usually means");
    expect(scoreExperience(profile(), job({ title: "Staff Engineer", experience_min_years: 3 })).value).toBe(1);
    expect(scoreExperience(profile(), job({ title: "Member of Technical Staff" })).value).toBeNull();
  });
});

describe("scorePreferences", () => {
  const inIndia = profile({ locations: ["Bangalore"], workModes: ["remote", "hybrid"] });
  const prefs = (p: MatchProfile, j: Partial<MatchJob>) => scorePreferences(p, job(j));
  it("doesn't count accepting everything as a match", () => {
    expect(prefs(profile(), { work_mode: "onsite", location: "Berlin", country: "DE" }).part.value).toBeNull();
  });
  it("matches cities by any spelling, and countries", () => {
    expect(prefs(inIndia, { location: "Bengaluru, India", country: "IN" }).part.value).toBe(1);
    expect(prefs(profile({ locations: ["India"] }), { location: "San Francisco; Pune", country: "US" }).part.value).toBe(1);
    expect(prefs(inIndia, { location: "Pune", country: "IN" }).part.value).toBe(0.5);
    expect(prefs(profile({ locations: ["SF"] }), { location: "Transfer Hub, Berlin", country: "DE" }).conflicts).toBe(1);
  });
  it("respects where a remote job is open to", () => {
    const remote = (location: string, country: string | null = null) => prefs(inIndia, { location, country, work_mode: "remote" });
    expect(remote("Remote, US", "US").conflicts).toBe(1);
    expect(remote("Remote, EMEA").conflicts).toBe(1);
    expect(remote("Remote, APAC")).toMatchObject({ conflicts: 0, part: { value: 1 } });
    expect(remote("Remote")).toMatchObject({ conflicts: 0, part: { value: 1 } });
  });
  it("compares pay only in the same currency", () => {
    const paid = profile({ salaryMin: 1_000_000 });
    expect(prefs(paid, { salary_currency: "INR", salary_annual_max: 900_000 }).conflicts).toBe(1);
    expect(prefs(paid, { salary_currency: "USD", salary_annual_max: 90_000 }).part.value).toBeNull();
  });
});

describe("inputs", () => {
  it("embeds the title and duties, not the requirements", () => {
    const text = jobText("Engineer", "About us\nWe are great.\nWhat you'll do\n• Build APIs\nRequirements\n• 5 years of Java");
    expect(text).toBe("Engineer\nBuild APIs");
  });
  it("is current only for the same profile and posting", () => {
    const stored = inputHash("p1", "c1", "ollama/x@1");
    expect([isCurrent(stored, "p1", "c1"), isCurrent(stored, "p2", "c1"), isCurrent(stored, "p1", "c2")]).toEqual([true, false, false]);
  });
  it("accepts only weights that add up to 100", () => {
    const weights = { skills: "35", experience: "20", responsibilities: "20", projects: "15", location: "10" };
    expect(weightsSchema.parse(weights).skills).toBe(35);
    for (const change of [{ skills: "36" }, { skills: "-5" }, { skills: "" }, { skills: "35.5" }]) expect(weightsSchema.safeParse({ ...weights, ...change }).success).toBe(false);
    expect(weightsSchema.safeParse({ skills: "0", experience: "0", responsibilities: "0", projects: "100", location: "0" }).success).toBe(false);
  });
});

describe("resume in matching", () => {
  const resume = { versionId: "v", skills: ["Docker"], projectSkills: ["React", "TypeScript"], projects: 2, experience: "" };
  it("scores projects by the job's skills they show", () => {
    const { report } = scoreJob(profile({ resume }), job());
    expect(part(report, "projects")).toMatchObject({ score: 50, detail: "Your projects use React, TypeScript." });
    // Docker is on the resume but not in the profile.
    expect(report.missingSkills).toEqual([]);
  });
  it("leaves projects out when there are none", () => {
    expect(part(scoreJob(profile({ resume: { ...resume, projects: 0 } }), job()).report, "projects")).toMatchObject({ score: null, share: 0 });
    expect(part(scoreJob(profile({ resume }), job({ required_skills: [], preferred_skills: [] })).report, "projects").score).toBeNull();
  });
});
