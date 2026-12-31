import "server-only";
import { z } from "zod";
import { aiEnv } from "@/config/env.server";

export type TextRequest = { system: string; prompt: string; schema: object; maxTokens: number; timeoutMs: number };
export type TextReply = { text: string; promptTokens: number | null; completionTokens: number | null };

/** One text model. Services never know which provider is behind it. */
export interface AIProvider {
  id: "ollama" | "huggingface";
  model: string;
  /** Asks for JSON in the shape of `schema`. Callers still validate it. */
  generate(request: TextRequest): Promise<TextReply>;
}

export class ProviderError extends Error {
  constructor(message: string, readonly kind: "error" | "timeout" | "rate_limited") { super(message); }
}

async function post(url: string, headers: Record<string, string>, body: object, timeoutMs: number): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs), cache: "no-store",
    });
    if (response.ok) return await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") throw new ProviderError("The model took too long", "timeout");
    throw new ProviderError(`The model could not be reached (${error instanceof Error ? error.message : "unknown error"})`, "error");
  }
  // 402 is Hugging Face's reply once the free credits are used up.
  throw new ProviderError(`The model returned ${response.status}`, [402, 429].includes(response.status) ? "rate_limited" : "error");
}

const count = z.number().nullish().transform((value) => value ?? null);
const messages = ({ system, prompt }: TextRequest) => [{ role: "system", content: system }, { role: "user", content: prompt }];

/** Docs: https://github.com/ollama/ollama/blob/main/docs/api.md */
const ollama = (baseUrl: string, model: string): AIProvider => ({
  id: "ollama", model,
  async generate(request) {
    const body = await post(`${baseUrl.replace(/\/+$/, "")}/api/chat`, {}, {
      model, messages: messages(request), stream: false, format: request.schema,
      options: { temperature: 0.2, num_predict: request.maxTokens, num_ctx: 8192 },
    }, request.timeoutMs);
    const reply = z.object({ message: z.object({ content: z.string() }), prompt_eval_count: count, eval_count: count }).safeParse(body);
    if (!reply.success) throw new ProviderError("The model sent an unexpected reply", "error");
    return { text: reply.data.message.content, promptTokens: reply.data.prompt_eval_count, completionTokens: reply.data.eval_count };
  },
});

/** Docs: https://huggingface.co/docs/inference-providers/tasks/chat-completion */
const huggingFace = (token: string, model: string): AIProvider => ({
  id: "huggingface", model,
  async generate(request) {
    const body = await post("https://router.huggingface.co/v1/chat/completions", { Authorization: `Bearer ${token}` }, {
      model, messages: messages(request), temperature: 0.2, max_tokens: request.maxTokens,
      response_format: { type: "json_schema", json_schema: { name: "reply", schema: request.schema, strict: true } },
    }, request.timeoutMs);
    const reply = z.object({
      choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
      usage: z.object({ prompt_tokens: count, completion_tokens: count }).nullish(),
    }).safeParse(body);
    if (!reply.success) throw new ProviderError("The model sent an unexpected reply", "error");
    return { text: reply.data.choices[0]!.message.content, promptTokens: reply.data.usage?.prompt_tokens ?? null, completionTokens: reply.data.usage?.completion_tokens ?? null };
  },
});

/** Null when no provider is set up. */
export function getTextProvider(): AIProvider | null {
  const env = aiEnv();
  if (env.provider === "ollama") return ollama(env.ollamaUrl, env.ollamaModel);
  if (env.provider === "huggingface" && env.hfToken) return huggingFace(env.hfToken, env.hfModel);
  return null;
}
