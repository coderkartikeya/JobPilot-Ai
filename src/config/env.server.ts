import "server-only";
import { z } from "zod";

/** Secrets. Read only where needed, so the app still runs without background workers. */
export function supabaseSecretKey(): string {
  return z
    .string({ error: "SUPABASE_SECRET_KEY is required for job syncing. See .env.example." })
    .min(1, "SUPABASE_SECRET_KEY is required for job syncing. See .env.example.")
    .parse(process.env.SUPABASE_SECRET_KEY);
}

const blank = (value: unknown) => (value === "" ? undefined : value);
const aiSchema = z.object({
  provider: z.preprocess(blank, z.enum(["ollama", "huggingface"], { error: "AI_PROVIDER must be ollama, huggingface or empty." }).optional()),
  ollamaUrl: z.preprocess(blank, z.url("OLLAMA_BASE_URL must be a URL").default("http://localhost:11434")),
  ollamaModel: z.preprocess(blank, z.string().default("qwen2.5:3b")),
  hfToken: z.preprocess(blank, z.string().optional()),
  hfModel: z.preprocess(blank, z.string().default("google/gemma-3-12b-it")),
});

/** AI is optional: with no provider set, features use their non-AI path. */
export const aiEnv = () =>
  aiSchema.parse({
    provider: process.env.AI_PROVIDER, ollamaUrl: process.env.OLLAMA_BASE_URL, ollamaModel: process.env.OLLAMA_MODEL,
    hfToken: process.env.HF_TOKEN, hfModel: process.env.HF_MODEL,
  });
