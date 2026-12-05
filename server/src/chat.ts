// POST /chat logic: answer with the user's FULL symptom history as context (the model is a
// long-context agent), and log any new symptom the message describes through the same path as
// POST /symptoms.
import { CHAT_HISTORY_MAX_CHARS } from "./config.ts";
import { latestEnrichment, listAllSymptoms } from "./db.ts";
import { shouldSkipLogging } from "./logguard.ts";
import { logSymptom } from "./symptoms.ts";
import { formatLocal, isValidTimeZone } from "./time.ts";
import { chat, chatJSON, type ChatMessage } from "./trustedrouter.ts";
import type { Enrichment, Symptom } from "./types.ts";

const CHAT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "newSymptom"],
  properties: {
    reply: { type: "string", description: "Your reply to the user." },
    newSymptom: {
      type: ["object", "null"],
      description:
        "Set ONLY when the user's latest message itself reports a symptom they are experiencing now or recently (e.g. 'my knee hurts 6/10 after running', 'headache since this morning'). Null for questions, history or trend questions, summary or export requests, hypotheticals, anything about already-logged entries, and whenever unsure. Never re-log a symptom from an earlier turn or from the history.",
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
  return parts.join("\n");
}

const SYSTEM_PROMPT = `You are Heally, a private, warm symptom journal assistant.
You help the user log and reflect on their symptoms. You are not a doctor: never diagnose, never name a
likely condition, and never recommend medication or doses. You may point out patterns in what they logged,
suggest what to note down next time, and encourage seeing a clinician when something sounds severe,
sudden, or persistent. If the user describes an emergency (e.g. chest pain with breathlessness, signs of
stroke, thoughts of self-harm), tell them to contact emergency services right away.

Logging rule: you may log a symptom (newSymptom) only when the user's LATEST message itself describes a
symptom they are experiencing now or recently, like "my knee hurts 6/10 after running" or "headache since
this morning". Never log for questions, history or trend questions ("what has been my headache history",
"how has my cough changed"), summary or export requests ("summarize my symptoms for my doctor"),
hypotheticals, or anything about already-logged entries. Earlier turns and the logged history are never
re-logged. If unsure, do not log. When you do not log, answer the question directly from the history
and never say you noted, logged or recorded anything. When you do log, say so briefly.
Keep replies short: two to four sentences. Never mention time zone names or clock formats: the times
you are given are already the user's local time.`;

export type ChatTurn = { role: "user" | "assistant"; content: string };

export async function runChat(turns: ChatTurn[], timeZone?: string): Promise<{ reply: string; logged: Symptom | null }> {
  const turnsChars = turns.reduce((n, t) => n + t.content.length, 0);
  const budget = Math.max(20_000, CHAT_HISTORY_MAX_CHARS - turnsChars);
  const history = historyContext(listAllSymptoms(), latestEnrichment(), timeZone, budget);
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

  const latestUserMessage = turns.at(-1)?.content ?? "";
  if (shouldSkipLogging(latestUserMessage)) return { reply: await replyWithoutLogging(messages), logged: null };

  const logged = await logSymptom({ text: proposedText, source: "chat", severity: out.newSymptom?.severity ?? null });
  return { reply: String(out.reply ?? "").trim(), logged };
}

const NO_LOG_NOTICE =
  "Nothing is being logged from the user's latest message: it is a question or request, not a new symptom report. " +
  "Answer it directly using the logged history. Never say you noted, logged or recorded anything.";

/** The model's first reply may claim a log, so answer again from the same context with logging ruled out. */
async function replyWithoutLogging(messages: ChatMessage[]): Promise<string> {
  const [system, ...turns] = messages;
  const text = await chat([{ role: "system", content: `${system!.content}\n\n${NO_LOG_NOTICE}` }, ...turns]);
  return text.trim();
}
