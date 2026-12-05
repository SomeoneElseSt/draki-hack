// POST /chat logic: answer with the user's FULL symptom history as context (the model is a
// long-context agent), and log any new symptom the message describes through the same path as
// POST /symptoms.
import { CHAT_HISTORY_MAX_CHARS } from "./config.ts";
import { latestEnrichment, listAllSymptoms, listVisits, listVitals } from "./db.ts";
import { logSymptom } from "./symptoms.ts";
import { formatLocal, isValidTimeZone } from "./time.ts";
import { chatJSON, type ChatMessage } from "./trustedrouter.ts";
import type { Enrichment, Symptom, VisitListItem, Vitals } from "./types.ts";
import { visitsContext } from "./visits.ts";
import { vitalsContext } from "./vitals.ts";

const VITALS_CONTEXT_DAYS = 14;
const VISITS_CONTEXT_COUNT = 5;

const CHAT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "newSymptom"],
  properties: {
    reply: { type: "string", description: "Your reply to the user." },
    newSymptom: {
      type: ["object", "null"],
      description:
        "Set only when the latest message reports a symptom happening now. Null for questions, summaries and history, and when unsure.",
      additionalProperties: false,
      required: ["symptom", "bodyArea", "severity"],
      properties: {
        symptom: { type: "string", description: "Short noun phrase for the symptom the user states, e.g. 'sore throat', 'wrist pain'." },
        bodyArea: { type: ["string", "null"], description: "Body area the user names, else null." },
        severity: { type: ["integer", "null"], minimum: 1, maximum: 10 },
      },
    },
  },
};

function symptomLine(s: Symptom, timeZone?: string): string {
  const st = s.structured;
  const severity = s.severity ?? st?.severity ?? null;
  const detail = st
    ? [st.symptom, st.bodyArea, st.duration, severity != null ? `severity ${severity}/10` : null, st.summary]
        .filter(Boolean)
        .join("; ")
    : s.text;
  return `- ${formatLocal(s.at, timeZone)} [${s.source}]: ${detail}`;
}

function enrichmentContext(e: Enrichment | undefined, timeZone?: string): string | null {
  if (!e || (e.possibilities.length === 0 && e.basedOn.length === 0)) return null;
  const lines = [
    `Latest enrichment (${formatLocal(e.updatedAt, timeZone)}) - what people with similar symptoms reported online, never a diagnosis:`,
    e.overview,
    ...e.possibilities.map((p) => `- ${p.label}: ${p.why}`),
  ];
  return lines.join("\n");
}

/**
 * The whole symptom log, newest first, plus the latest enrichment. Trimmed newest-first only when
 * it would not fit the context budget, with a line saying how many older entries were left out.
 */
export function historyContext(
  symptoms: Symptom[],
  enrichment: Enrichment | undefined,
  timeZone?: string,
  budget = CHAT_HISTORY_MAX_CHARS,
  vitals: Vitals[] = [],
  visits: VisitListItem[] = [],
): string {
  const zone = isValidTimeZone(timeZone) ? timeZone : undefined;
  const parts: string[] = [];
  if (symptoms.length === 0) {
    parts.push("The user has not logged any symptoms yet.");
  } else {
    const lines: string[] = [];
    let used = 0;
    for (const s of symptoms) {
      const line = symptomLine(s, zone);
      if (used + line.length + 1 > budget) break;
      lines.push(line);
      used += line.length + 1;
    }
    const omitted = symptoms.length - lines.length;
    parts.push(`The user's logged symptoms, newest first (times are the user's local time${zone ? "" : ", UTC"}):`);
    parts.push(lines.join("\n"));
    if (omitted > 0) parts.push(`(${omitted} older symptom${omitted === 1 ? "" : "s"} not shown: context limit.)`);
  }
  const enrichmentBlock = enrichmentContext(enrichment, zone);
  if (enrichmentBlock) parts.push(enrichmentBlock);
  const vitalsBlock = vitalsContext(vitals);
  if (vitalsBlock) parts.push(vitalsBlock);
  const visitsBlock = visitsContext(visits, zone);
  if (visitsBlock) parts.push(visitsBlock);
  return parts.join("\n");
}

const SYSTEM_PROMPT = `You are Heally, a private, warm symptom journal assistant.
You help the user log and reflect on their symptoms. You are not a doctor: never diagnose, never name a
likely condition, and never recommend medication or doses. You may point out patterns in what they logged,
suggest what to note down next time, and encourage seeing a clinician when something sounds severe,
sudden, or persistent. If the user describes an emergency (e.g. chest pain with breathlessness, signs of
stroke, thoughts of self-harm), tell them to contact emergency services right away.

Logging rule: set newSymptom only when the latest user message itself states a symptom they have right
now. A request to summarize, list, explain or look back at symptoms is never a symptom report, even if
earlier symptoms are in the log: newSymptom is null. Never take a symptom from the log or from your own
reply. If unsure, null. When you don't log, never say you
noted, logged or recorded anything; when you do, say so briefly.
Keep replies short: two to four sentences. Never mention time zone names or clock formats: the times
you are given are already the user's local time.`;

type ProposedSymptom = { symptom: string; bodyArea: string | null; severity: number | null };

const SIDE_WORDS = new Set(["left", "right", "upper", "lower", "mild", "sore"]);

/** True when a key word of the model's symptom/bodyArea shows up in the user's message. */
function mentionsSymptom(message: string, proposed: ProposedSymptom): boolean {
  const lower = message.toLowerCase();
  const words = `${proposed.symptom ?? ""} ${proposed.bodyArea ?? ""}`.toLowerCase().split(/[^a-z]+/);
  return words.some((w) => w.length >= 3 && !SIDE_WORDS.has(w) && lower.includes(w));
}

export type ChatTurn = { role: "user" | "assistant"; content: string };

export async function runChat(turns: ChatTurn[], timeZone?: string): Promise<{ reply: string; logged: Symptom | null }> {
  const turnsChars = turns.reduce((n, t) => n + t.content.length, 0);
  const budget = Math.max(20_000, CHAT_HISTORY_MAX_CHARS - turnsChars);
  const history = historyContext(listAllSymptoms(), latestEnrichment(), timeZone, budget, listVitals(VITALS_CONTEXT_DAYS), listVisits(VISITS_CONTEXT_COUNT));
  const messages: ChatMessage[] = [
    { role: "system", content: `${SYSTEM_PROMPT}\n\n${history}` },
    ...turns,
  ];
  const out = await chatJSON<{ reply: string; newSymptom: ProposedSymptom | null }>(messages, "chat_reply", CHAT_SCHEMA);
  const reply = String(out.reply ?? "").trim();
  const userMessage = turns.at(-1)?.content.trim() ?? "";
  if (!out.newSymptom || !mentionsSymptom(userMessage, out.newSymptom)) return { reply, logged: null };

  // The stored text is always the user's own message, never model-written text.
  const logged = await logSymptom({ text: userMessage, source: "chat", severity: out.newSymptom.severity ?? null });
  return { reply, logged };
}
