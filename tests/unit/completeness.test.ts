import { expect, it } from "vitest";
import { profileCompleteness } from "@/services/profile/completeness";
import { profileFixture } from "../profile-fixture";

it("reports 100% for a full profile and names what is missing otherwise", () => {
  expect(profileCompleteness(profileFixture())).toEqual({ percent: 100, missing: [] });
  expect(profileCompleteness(profileFixture({ education: [], salaryMin: "" }))).toEqual({
    percent: 75, missing: ["Education", "Expected salary"],
  });
});
