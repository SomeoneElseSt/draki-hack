// Thin client for context.dev web search. With CONTEXT_DEV_API_KEY it also fetches relevant
// passages (highlights) from each page; without a key it uses keyless search, which returns only
// titles, URLs and descriptions and is rate limited.
import { CONTEXT_DEV_API_KEY, CONTEXT_DEV_ZDR } from "./config.ts";

export type SearchHit = { url: string; title: string; description: string; passages: string[] };

type RawResult = {
  url?: string;
  title?: string;
  description?: string;
  highlights?: { code?: string; highlights?: unknown } | null;
};

function passagesOf(h: RawResult["highlights"]): string[] {
  if (!h || h.code !== "SUCCESS" || !Array.isArray(h.highlights)) return [];
  return h.highlights
    .map((p) => (typeof p === "string" ? p : typeof (p as { text?: unknown })?.text === "string" ? (p as { text: string }).text : ""))
    .filter(Boolean);
}

// Keyless search allows about 2 requests at a time (more get 429), so limit concurrency and retry 429s.
const MAX_CONCURRENT = CONTEXT_DEV_API_KEY ? 6 : 2;
let active = 0;
const waiting: (() => void)[] = [];
async function limited<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((resolve) => waiting.push(resolve));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

export async function webSearch(
  query: string,
  opts: { numResults?: number; includeDomains?: string[] } = {},
): Promise<SearchHit[]> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await limited(() => searchOnce(query, opts));
    } catch (err) {
      if (!(err instanceof RateLimited) || attempt >= 2) throw err;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
}

class RateLimited extends Error {}

async function searchOnce(query: string, opts: { numResults?: number; includeDomains?: string[] } = {}): Promise<SearchHit[]> {
  const body: Record<string, unknown> = { query, numResults: opts.numResults ?? 6, descriptionMaxCharacters: 400 };
  if (opts.includeDomains?.length) body.includeDomains = opts.includeDomains;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (CONTEXT_DEV_API_KEY) {
    headers.Authorization = `Bearer ${CONTEXT_DEV_API_KEY}`;
    body.highlightsOptions = { enabled: true, maxCharacters: 1200 };
    body.timeoutOpts = { milliseconds: 25_000, behavior: "return-partial" };
    if (CONTEXT_DEV_ZDR) body.zdr = "enabled";
  }
  const res = await fetch("https://api.context.dev/v1/web/search", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(40_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 429) throw new RateLimited(`context.dev 429: ${text.slice(0, 200)}`);
    throw new Error(`context.dev ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as { results?: RawResult[] };
  return (data.results ?? [])
    .filter((r) => typeof r.url === "string" && r.url.startsWith("http"))
    .map((r) => ({
      url: r.url!,
      title: String(r.title ?? r.url),
      description: String(r.description ?? ""),
      passages: passagesOf(r.highlights),
    }));
}
