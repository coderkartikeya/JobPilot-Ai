import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cosine, getEmbeddingService } from "@/services/ai/embeddings";

const vector = (first: number) => [first, ...Array<number>(383).fill(0)];
const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); fetchMock.mockReset(); });
const provider = (name: string, token = "") => { vi.stubEnv("AI_PROVIDER", name); vi.stubEnv("HF_TOKEN", token); };

it("is off unless a usable provider is set", () => {
  provider("");
  expect(getEmbeddingService()).toBeNull();
  provider("huggingface");
  expect(getEmbeddingService()).toBeNull();
  provider("openai");
  expect(() => getEmbeddingService()).toThrow("AI_PROVIDER");
});

it("reads Ollama replies", async () => {
  provider("ollama");
  fetchMock.mockResolvedValue(Response.json({ embeddings: [vector(1), vector(2)] }));
  expect(await getEmbeddingService()!.embed(["a", "b"])).toEqual([vector(1), vector(2)]);
  expect(String(fetchMock.mock.calls[0]![0])).toBe("http://localhost:11434/api/embed");
});

it("reads Hugging Face replies in order and sends the token", async () => {
  provider("huggingface", "hf_test");
  fetchMock.mockResolvedValue(Response.json({ data: [{ index: 1, embedding: vector(2) }, { index: 0, embedding: vector(1) }] }));
  expect(await getEmbeddingService()!.embed(["a", "b"])).toEqual([vector(1), vector(2)]);
  expect(fetchMock.mock.calls[0]![1]!.headers).toMatchObject({ Authorization: "Bearer hf_test" });
});

it("retries busy servers, but not bad requests or malformed replies", async () => {
  provider("ollama");
  fetchMock.mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(Response.json({ embeddings: [vector(1)] }));
  await getEmbeddingService()!.embed(["a"]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  fetchMock.mockReset().mockResolvedValue(new Response("", { status: 404 }));
  await expect(getEmbeddingService()!.embed(["a"])).rejects.toThrow("returned 404");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  // 768 numbers is what nomic-embed-text returns; it doesn't fit the column.
  fetchMock.mockReset().mockResolvedValue(Response.json({ embeddings: [[...vector(1), ...vector(1)]] }));
  await expect(getEmbeddingService()!.embed(["a"])).rejects.toThrow("unexpected reply");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("measures similarity", () => {
  expect(cosine([1, 0], [2, 0])).toBe(1);
  expect(cosine([1, 0], [0, 3])).toBe(0);
  expect(cosine([0, 0], [1, 1])).toBe(0);
});
