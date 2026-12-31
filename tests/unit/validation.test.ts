import { describe, expect, it } from "vitest";
import { resetPasswordSchema, signupSchema } from "@/lib/validation/auth";
import { profileSchema } from "@/lib/validation/profile";
import { profileFixture } from "../profile-fixture";

const issuePaths = (values: Parameters<typeof profileFixture>[0]) =>
  profileSchema.safeParse(profileFixture(values)).error?.issues.map((issue) => issue.path[0]) ?? [];

describe("profileSchema", () => {
  it("turns form strings into numbers and blanks into null", () => {
    const result = profileSchema.parse(profileFixture({ noticePeriodDays: "", salaryMin: "0" }));
    expect(result).toMatchObject({ yearsExperience: 2.5, noticePeriodDays: null, salaryMin: 0 });
    expect(result.education[0]!.graduationYear).toBe(2023);
  });
  it("removes duplicate tags regardless of case and spacing", () => {
    expect(profileSchema.parse(profileFixture({ skills: ["React", " react ", "Node  js", "node js"] })).skills)
      .toEqual(["React", "Node  js"]);
  });
  it.each([
    [{ yearsExperience: "" }, "yearsExperience"],
    [{ yearsExperience: "61" }, "yearsExperience"],
    [{ salaryMin: "-5" }, "salaryMin"],
    [{ salaryMin: "1e5" }, "salaryMin"],
    [{ noticePeriodDays: "400" }, "noticePeriodDays"],
    [{ skills: [] }, "skills"],
    [{ jobTitles: [] }, "jobTitles"],
    [{ workModes: [] }, "workModes"],
    [{ phone: "call me" }, "phone"],
    [{ contactEmail: "nope" }, "contactEmail"],
  ])("rejects %j", (override, path) => {
    expect(issuePaths(override)).toContain(path);
  });
});

describe("auth schemas", () => {
  it("normalises email and limits password length in bytes", () => {
    const base = { fullName: "A", email: " Me@Example.COM ", password: "long-enough" };
    expect(signupSchema.parse(base).email).toBe("me@example.com");
    expect(signupSchema.safeParse({ ...base, password: "short" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, password: "é".repeat(40) }).success).toBe(false);
  });
  it("requires matching passwords", () => {
    const result = resetPasswordSchema.safeParse({ password: "long-enough", confirmPassword: "different" });
    expect(result.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });
});
