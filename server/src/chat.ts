// POST /chat logic: answer with the user's FULL symptom history as context (the model is a
// long-context agent), and log any new symptom the message describes through the same path as
// POST /symptoms.
import { CHAT_HISTORY_MAX_CHARS } from "./config.ts";
import { latestEnrichment, listAllSymptoms, listVitals } from "./db.ts";
import { logSymptom } from "./symptoms.ts";
import { formatLocal, isValidTimeZone } from "./time.ts";
import { chatJSON, type ChatMessage } from "./trustedrouter.ts";
import type { Enrichment, Symptom, Vitals } from "./types.ts";
import { vitalsContext } from "./vitals.ts";

const VITALS_CONTEXT_DAYS = 14;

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
      required: ["text", "severity"],
      properties: {
        text: { type: "string", description: "The symptom in the user's own words, first person." },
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
  return parts.join("\n");
}

const SYSTEM_PROMPT = `You are Heally, a private, warm symptom journal assistant.
You help the user log and reflect on their symptoms. You are not a doctor: never diagnose, never name a
likely condition, and never recommend medication or doses. You may point out patterns in what they logged,
suggest what to note down next time, and encourage seeing a clinician when something sounds severe,
sudden, or persistent. If the user describes an emergency (e.g. chest pain with breathlessness, signs of
stroke, thoughts of self-harm), tell them to contact emergency services right away.

Logging rule: log a symptom (newSymptom) only when the latest message reports a symptom happening now.
Never log for questions, summaries or history. If unsure, don't log. When you don't log, never say you
noted, logged or recorded anything; when you do, say so briefly.
Keep replies short: two to four sentences. Never mention time zone names or clock formats: the times
you are given are already the user's local time.`;

export type ChatTurn = { role: "user" | "assistant"; content: string };

export async function runChat(turns: ChatTurn[], timeZone?: string): Promise<{ reply: string; logged: Symptom | null }> {
  const turnsChars = turns.reduce((n, t) => n + t.content.length, 0);
  const budget = Math.max(20_000, CHAT_HISTORY_MAX_CHARS - turnsChars);
  const history = historyContext(listAllSymptoms(), latestEnrichment(), timeZone, budget, listVitals(VITALS_CONTEXT_DAYS));
  const messages: ChatMessage[] = [
    { role: "system", content: `${SYSTEM_PROMPT}\n\n${history}` },
    ...turns,
  ];
  const out = await chatJSON<{ reply: string; newSymptom: { text: string; severity: number | null } | null }>(
    messages,
    "chat_reply",
    CHAT_SCHEMA,
  );
  const proposedText = out.newSymptom?.text?.trim();
  if (!proposedText) return { reply: String(out.reply ?? "").trim(), logged: null };


  const logged = await logSymptom({ text: proposedText, source: "chat", severity: out.newSymptom?.severity ?? null });
  return { reply: String(out.reply ?? "").trim(), logged };
}
