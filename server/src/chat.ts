// POST /chat logic: answer with the user's symptom history as context, and log any new symptom
// the message describes through the same path as POST /symptoms.
import { listSymptoms } from "./db.ts";
import { logSymptom } from "./symptoms.ts";
import { chatJSON, type ChatMessage } from "./trustedrouter.ts";
import type { Symptom } from "./types.ts";

const CHAT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "newSymptom"],
  properties: {
    reply: { type: "string", description: "Your reply to the user." },
    newSymptom: {
      type: ["object", "null"],
      description: "Set only if the user's latest message reports a symptom they are experiencing now or recently; else null.",
      additionalProperties: false,
      required: ["text", "severity"],
      properties: {
        text: { type: "string", description: "The symptom in the user's own words, first person." },
        severity: { type: ["integer", "null"], minimum: 1, maximum: 10 },
      },
    },
  },
};

function historyContext(symptoms: Symptom[]): string {
  if (symptoms.length === 0) return "The user has not logged any symptoms yet.";
  const lines = symptoms.map((s) => {
    const st = s.structured;
    const detail = st
      ? [st.symptom, st.bodyArea, st.duration, st.severity != null ? `severity ${st.severity}/10` : null].filter(Boolean).join(", ")
      : s.text;
    return `- ${s.at.slice(0, 16).replace("T", " ")}: ${detail}`;
  });
  return `The user's logged symptoms, newest first:\n${lines.join("\n")}`;
}

const SYSTEM_PROMPT = `You are Heally, a private, warm symptom journal assistant.
You help the user log and reflect on their symptoms. You are not a doctor: never diagnose, never name a
likely condition, and never recommend medication or doses. You may point out patterns in what they logged,
suggest what to note down next time, and encourage seeing a clinician when something sounds severe,
sudden, or persistent. If the user describes an emergency (e.g. chest pain with breathlessness, signs of
stroke, thoughts of self-harm), tell them to contact emergency services right away.
Keep replies short: two to four sentences.`;

export type ChatTurn = { role: "user" | "assistant"; content: string };

export async function runChat(turns: ChatTurn[]): Promise<{ reply: string; logged: Symptom | null }> {
  const messages: ChatMessage[] = [
    { role: "system", content: `${SYSTEM_PROMPT}\n\n${historyContext(listSymptoms(30))}` },
    ...turns,
  ];
  const out = await chatJSON<{ reply: string; newSymptom: { text: string; severity: number | null } | null }>(
    messages,
    "chat_reply",
    CHAT_SCHEMA,
  );
  let logged: Symptom | null = null;
  if (out.newSymptom?.text?.trim()) {
    logged = await logSymptom({ text: out.newSymptom.text.trim(), source: "chat", severity: out.newSymptom.severity ?? null });
  }
  return { reply: String(out.reply ?? "").trim(), logged };
}
