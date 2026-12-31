import { describe, expect, it } from "vitest";
import { isGuestOnlyPath, isProtectedPath, safeNextPath } from "@/lib/auth/redirects";

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/dashboard/settings?tab=a#b")).toBe("/dashboard/settings?tab=a#b");
  });
  it.each([
    "https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "/.//evil.com", "/a/..//evil.com",
    "javascript:alert(1)", "", null, undefined, ["/a"],
  ])("rejects %j", (value) => {
    expect(safeNextPath(value)).toBe("/dashboard");
  });
});

describe("path rules", () => {
  it("matches whole segments only", () => {
    expect(isProtectedPath("/dashboard/settings")).toBe(true);
    expect(isProtectedPath("/reset-password")).toBe(true);
    expect(isProtectedPath("/dashboards")).toBe(false);
    expect(isGuestOnlyPath("/login")).toBe(true);
    expect(isGuestOnlyPath("/")).toBe(false);
  });
});
