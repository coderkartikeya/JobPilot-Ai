const TIMEOUT_MS = 45_000;
const ATTEMPTS = 3;
const MIN_GAP_MS = 250;

export class SourceError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "SourceError";
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const nextSlot = new Map<string, number>();

/** Spaces out requests to one host within this process. */
async function takeTurn(host: string) {
  const now = Date.now();
  const at = Math.max(now, nextSlot.get(host) ?? 0);
  nextSlot.set(host, at + MIN_GAP_MS);
  if (at > now) await sleep(at - now);
}

function retryDelay(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  if (retryAfter && Number.isFinite(seconds)) return Math.min(seconds * 1000, 30_000);
  return 500 * 2 ** attempt + Math.random() * 250;
}

export type JsonResponse = { status: "unchanged" } | { status: "ok"; body: unknown; etag: string | null };

/** GET with timeout, spacing and retries. Only 429, 5xx and network failures are retried. */
export async function fetchJson(url: string, etag: string | null = null): Promise<JsonResponse> {
  let failure = new SourceError("No response");
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    await takeTurn(new URL(url).host);
    let retryAfter: string | null = null;
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "JobPilotAI/1.0", ...(etag && { "If-None-Match": etag }) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: "error",
        cache: "no-store",
      });
      if (response.status === 304) return { status: "unchanged" };
      if (response.ok) return { status: "ok", body: await response.json(), etag: response.headers.get("etag") };
      failure = new SourceError(
        response.status === 404 ? "This board doesn't exist or isn't public" : `The job board returned ${response.status}`,
        response.status,
      );
      if (response.status !== 429 && response.status < 500) throw failure;
      retryAfter = response.headers.get("retry-after");
    } catch (error) {
      if (error === failure) throw error;
      failure = new SourceError(`Could not reach the job board: ${error instanceof Error ? error.message : "unknown error"}`);
    }
    if (attempt < ATTEMPTS - 1) await sleep(retryDelay(attempt, retryAfter));
  }
  throw failure;
}
