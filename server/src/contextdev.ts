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

export async function webSearch(query: string, numResults = 6): Promise<SearchHit[]> {
  const body: Record<string, unknown> = { query, numResults, descriptionMaxCharacters: 400 };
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
