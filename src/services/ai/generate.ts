import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/types/database";
import { ProviderError, type AIProvider } from "./text";

/** Per person. Protects a free quota, or your own computer, from a loop or a bored visitor. */
export const HOURLY_LIMIT = 20;
const ATTEMPTS = 2;

export type Generated<T> = { ok: true; data: T } | { ok: false; reason: "limit" | "failed" };
type Request<T> = { feature: string; system: string; prompt: string; schema: z.ZodType<T>; maxTokens: number; timeoutMs: number };

/**
 * Asks the model and checks the shape of its reply. Never throws for a model problem: callers
 * fall back to rules. `timeoutMs` covers all attempts together. `db` is the signed-in user's client.
 */
export async function generateObject<T>(db: SupabaseClient<Database>, provider: AIProvider, request: Request<T>): Promise<Generated<T>> {
  const log = async (status: string, started: number, reply?: { promptTokens: number | null; completionTokens: number | null }, error?: string) => {
    const saved = await db.rpc("log_ai_usage", {
      p_provider: provider.id, p_model: provider.model, p_feature: request.feature, p_status: status,
      p_prompt_tokens: reply?.promptTokens ?? null, p_completion_tokens: reply?.completionTokens ?? null,
      p_latency_ms: Date.now() - started, p_error: error ?? null,
    } as Database["public"]["Functions"]["log_ai_usage"]["Args"]);
    if (saved.error) console.error("Logging AI usage failed", saved.error);
  };

  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count, error } = await db.from("ai_usage_logs").select("id", { count: "exact", head: true }).gte("created_at", since);
  if (error) console.error("Reading AI usage failed", error);
  if (error || (count ?? 0) >= HOURLY_LIMIT) return { ok: false, reason: error ? "failed" : "limit" };

  const schema: Record<string, unknown> = { ...z.toJSONSchema(request.schema) };
  delete schema.$schema;
  const deadline = Date.now() + request.timeoutMs;
  for (let attempt = 0; attempt < ATTEMPTS && deadline - Date.now() > 3_000; attempt++) {
    const started = Date.now();
    try {
      const reply = await provider.generate({ ...request, schema, timeoutMs: deadline - started });
      const parsed = request.schema.safeParse(parseJson(reply.text));
      await log(parsed.success ? "ok" : "invalid_output", started, reply);
      if (parsed.success) return { ok: true, data: parsed.data };
    } catch (cause) {
      const kind = cause instanceof ProviderError ? cause.kind : "error";
      console.error(`AI ${request.feature} failed`, cause);
      await log(kind, started, undefined, cause instanceof Error ? cause.message : "unknown");
      if (kind !== "error") break;
    }
  }
  return { ok: false, reason: "failed" };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ""));
  } catch {
    return null;
  }
}
