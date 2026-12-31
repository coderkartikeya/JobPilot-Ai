const BASE = "http://internal.invalid";

/** Returns `value` only if it is a path on this site; blocks open redirects. */
export function safeNextPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return fallback;
    const path = url.pathname + url.search + url.hash;
    // Normalising "/.//evil.com" can itself produce a protocol-relative path.
    return path.startsWith("//") ? fallback : path;
  } catch {
    return fallback;
  }
}

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export const isProtectedPath = (path: string) =>
  ["/dashboard", "/onboarding", "/reset-password"].some((prefix) => matches(path, prefix));

export const isGuestOnlyPath = (path: string) =>
  ["/login", "/signup", "/forgot-password"].some((prefix) => matches(path, prefix));
