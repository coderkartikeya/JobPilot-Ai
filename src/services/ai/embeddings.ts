import "server-only";
import { z } from "zod";
import { aiEnv } from "@/config/env.server";

/** Fixed by the `vector(384)` columns. */
const DIMENSIONS = 384;
const ATTEMPTS = 3;
const vectors = z.array(z.array(z.number()).length(DIMENSIONS));

export interface EmbeddingBackend {
  label: string;
  /** Stored with each vector: vectors from different backends are never compared. */
  modelKey: string;
  request(texts: string[]): { url: string; headers?: Record<string, string>; body: object };
  parse(body: unknown): number[][];
}

const ollama = (baseUrl: string): EmbeddingBackend => ({
  label: "all-MiniLM-L6-v2 through Ollama",
  modelKey: "ollama/all-minilm",
  request: (input) => ({ url: `${baseUrl.replace(/\/+$/, "")}/api/embed`, body: { model: "all-minilm", input, truncate: true } }),
  parse: (body) => z.object({ embeddings: vectors }).parse(body).embeddings,
});

/** Docs: https://huggingface.co/docs/inference-providers/guides/embeddings */
const huggingFace = (token: string): EmbeddingBackend => ({
  label: "all-MiniLM-L6-v2 through Hugging Face",
  modelKey: "hf/sentence-transformers/all-MiniLM-L6-v2",
  request: (input) => ({
    url: "https://router.huggingface.co/v1/embeddings",
    headers: { Authorization: `Bearer ${token}` },
    body: { model: "sentence-transformers/all-MiniLM-L6-v2:hf-inference", input },
  }),
  parse: (body) => {
    const { data } = z.object({ data: z.array(z.object({ index: z.number(), embedding: z.array(z.number()) })) }).parse(body);
    return vectors.parse(data.sort((a, b) => a.index - b.index).map((item) => item.embedding));
  },
});

export class EmbeddingError extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class EmbeddingService {
  constructor(private readonly backend: EmbeddingBackend) {}
  get modelKey() { return this.backend.modelKey; }
  get label() { return this.backend.label; }

  /** One vector per text, in order. Throws EmbeddingError; callers fall back to scoring without it. */
  async embed(texts: string[], { timeoutMs = 60_000, attempts = ATTEMPTS } = {}): Promise<number[][]> {
    const { url, headers, body } = this.backend.request(texts);
    let failure = "";
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (attempt > 0) await sleep(500 * 2 ** attempt);
      let response: Response;
      try {
        response = await fetch(url, {
          method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs), cache: "no-store",
        });
      } catch (error) {
        failure = `could not be reached (${error instanceof Error ? error.message : "unknown error"})`;
        continue;
      }
      if (response.ok) {
        try {
          const result = this.backend.parse(await response.json());
          if (result.length === texts.length) return result;
        } catch {
          // Falls through: a malformed reply won't improve by asking again.
        }
        throw new EmbeddingError(`${this.label} sent an unexpected reply`);
      }
      failure = `returned ${response.status}`;
      if (response.status !== 429 && response.status < 500) break;
    }
    throw new EmbeddingError(`${this.label} ${failure}`);
  }
}

/** Null when no provider is set up. */
export function getEmbeddingService(): EmbeddingService | null {
  const env = aiEnv();
  if (env.provider === "ollama") return new EmbeddingService(ollama(env.ollamaUrl));
  if (env.provider === "huggingface" && env.hfToken) return new EmbeddingService(huggingFace(env.hfToken));
  return null;
}

export const toVector = (values: number[]) => `[${values.join(",")}]`;

export function cosine(a: number[], b: number[]): number {
  let [dot, sizeA, sizeB] = [0, 0, 0];
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    sizeA += a[i]! ** 2;
    sizeB += b[i]! ** 2;
  }
  return sizeA && sizeB ? dot / Math.sqrt(sizeA * sizeB) : 0;
}
