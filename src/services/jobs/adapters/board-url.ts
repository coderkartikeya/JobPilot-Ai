import type { BoardKind } from "../types";

const HOSTS: Record<string, BoardKind> = {
  "boards.greenhouse.io": "greenhouse",
  "job-boards.greenhouse.io": "greenhouse",
  "boards-api.greenhouse.io": "greenhouse",
  "jobs.lever.co": "lever",
  "api.lever.co": "lever",
  "jobs.ashbyhq.com": "ashby",
  "api.ashbyhq.com": "ashby",
};
const API_PREFIX = /^\/(?:v1\/boards|v0\/postings|posting-api\/job-board)(?=\/)/;
const TOKEN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,99}$/u;

export type BoardRef = { kind: BoardKind; identifier: string };

/** Reads the platform and company from a job board link, e.g. https://jobs.lever.co/acme/123. */
export function parseBoardUrl(input: string): BoardRef | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    return null;
  }
  const kind = HOSTS[url.hostname];
  if (!kind) return null;
  const embedded = url.pathname.startsWith("/embed/") ? url.searchParams.get("for") : null;
  let identifier: string;
  try {
    identifier = embedded ?? decodeURIComponent(url.pathname.replace(API_PREFIX, "").split("/")[1] ?? "");
  } catch {
    return null;
  }
  if (!TOKEN.test(identifier)) return null;
  // Ashby board names are case-sensitive.
  return { kind, identifier: kind === "ashby" ? identifier : identifier.toLowerCase() };
}
