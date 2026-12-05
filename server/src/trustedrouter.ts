// Thin client for TrustedRouter's OpenAI-compatible API. Every call uses the E2EE models from
// config.ts; nothing here falls back to another model.
import {
  E2EE_CHAT_MODEL,
  E2EE_TRANSCRIBE_MODEL,
  TRUSTED_ROUTER_API_KEY,
  TRUSTED_ROUTER_BASE_URL,
} from "./config.ts";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export class TrustedRouterError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function authHeaders(): Record<string, string> {
  if (!TRUSTED_ROUTER_API_KEY) throw new TrustedRouterError("TRUSTED_ROUTER_API_KEY is not set on the server", 503);
  return { Authorization: `Bearer ${TRUSTED_ROUTER_API_KEY}` };
}

async function readError(res: Response): Promise<TrustedRouterError> {
  const body = await res.text().catch(() => "");
  return new TrustedRouterError(`TrustedRouter ${res.status}: ${body.slice(0, 500)}`, res.status >= 500 ? 502 : res.status);
}

/** Plain chat completion; returns the assistant's text. */
export async function chat(messages: ChatMessage[], opts: { jsonSchema?: { name: string; schema: object }; timeoutMs?: number } = {}): Promise<string> {
  const body: Record<string, unknown> = { model: E2EE_CHAT_MODEL, messages };
  if (opts.jsonSchema) {
    body.response_format = { type: "json_schema", json_schema: { name: opts.jsonSchema.name, strict: true, schema: opts.jsonSchema.schema } };
  }
  const res = await fetch(`${TRUSTED_ROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000),
  });
  if (!res.ok) throw await readError(res);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new TrustedRouterError("TrustedRouter returned no message content", 502);
  return content;
}

/** Chat completion that must come back as JSON matching `schema`; returns the parsed object. */
export async function chatJSON<T>(messages: ChatMessage[], name: string, schema: object, timeoutMs?: number): Promise<T> {
  const text = await chat(messages, { jsonSchema: { name, schema }, timeoutMs });
  // Some routes wrap JSON in prose or code fences despite response_format; take the outermost object.
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new TrustedRouterError("Model did not return JSON", 502);
  return JSON.parse(text.slice(start, end + 1)) as T;
}

/** Speech to text. `file` is the uploaded audio (WAV or MP3, at most 7 MiB, 10 minutes). */
export async function transcribe(file: Blob, filename: string): Promise<string> {
  const form = new FormData();
  form.append("model", E2EE_TRANSCRIBE_MODEL);
  form.append("file", file, filename);
  const res = await fetch(`${TRUSTED_ROUTER_BASE_URL}/audio/transcriptions`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw await readError(res);
  const data = (await res.json()) as { text?: string };
  if (typeof data.text !== "string") throw new TrustedRouterError("TrustedRouter returned no transcript", 502);
  return data.text.trim();
}
