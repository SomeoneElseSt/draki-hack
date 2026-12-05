// The one code path that logs a symptom: store it first, then have the LLM structure it. Used by
// POST /symptoms, by chat when a message describes a symptom, and by voice/Watch uploads.
import { insertSymptom, setStructured } from "./db.ts";
import { chatJSON } from "./trustedrouter.ts";
import type { StructuredSymptom, Symptom, SymptomSource } from "./types.ts";

const STRUCTURE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["symptom", "bodyArea", "duration", "severity", "summary"],
  properties: {
    symptom: {
      type: "string",
      description: "Short noun phrase naming the symptom, including the body part when mentioned, e.g. 'lower back pain', 'sore throat', 'headache'. Lowercase, no verb forms.",
    },
    bodyArea: { type: ["string", "null"], description: "Body area if stated or obvious, keeping the side the user names: 'left knee', 'right shoulder', 'lower back'; else null." },
    duration: { type: ["string", "null"], description: "Normalised short phrase, e.g. 'since this morning', '2 hours', '3 days'; else null." },
    severity: { type: ["integer", "null"], minimum: 1, maximum: 10, description: "1 mild to 10 worst, from 'N out of 10', 'N/10', or words like mild/moderate/severe; null if not stated." },
    summary: { type: "string", description: "One neutral sentence in plain language, not a copy of the raw text." },
  },
};

const STRUCTURE_PROMPT = `You turn a person's own description of a symptom into structured fields.
Only restate what they said. Do not diagnose, name conditions, or give medical advice. Use null only
for what is truly not stated or clearly implied.

- symptom: a short noun phrase that reads well on its own as a card title, and includes the body part
  when one is mentioned: "lower back pain", "sore throat", "headache". Never a bare verb or vague
  word like "aching".
- bodyArea: the body part or area, e.g. "lower back", "throat". Fill it whenever the symptom names one,
  and keep the side when the user names one: "left knee", not "knee"; "right shoulder".
- duration: normalise what they said to a short phrase: "since this morning", "2 hours", "3 days".
  "Since I woke up" is "since this morning" when it is morning, else keep their wording.
- severity: extract the 1-10 number whenever they give one: "4 out of 10", "4/10", "maybe 4" -> 4.
  Words map roughly: mild -> 2-3, moderate -> 5, severe -> 8. Null only if they say nothing about it.
- summary: one neutral sentence, e.g. "Lower back ache since waking, about 4/10, worse when bending."
  Never echo the raw text verbatim.`;

function clampSeverity(n: unknown): number | null {
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return Math.min(10, Math.max(1, Math.round(n)));
}

export async function structureSymptom(text: string): Promise<StructuredSymptom> {
  const out = await chatJSON<StructuredSymptom>(
    [
      { role: "system", content: STRUCTURE_PROMPT },
      { role: "user", content: text },
    ],
    "structured_symptom",
    STRUCTURE_SCHEMA,
  );
  return {
    symptom: String(out.symptom ?? "").trim() || "unspecified",
    bodyArea: out.bodyArea ? String(out.bodyArea) : null,
    duration: out.duration ? String(out.duration) : null,
    severity: clampSeverity(out.severity),
    summary: String(out.summary ?? "").trim(),
  };
}

/**
 * Stores the symptom, then structures it. If the LLM call fails the symptom is still kept, with
 * structured = null and structureError set, so nothing the user logged is lost.
 */
export async function logSymptom(input: { text: string; source: SymptomSource; at?: string; severity?: number | null }): Promise<Symptom> {
  const stored = insertSymptom(input);
  try {
    const structured = await structureSymptom(input.text);
    // A severity the user gave explicitly wins over the model's guess.
    if (input.severity != null) structured.severity = input.severity;
    return setStructured(stored.id, structured, null);
  } catch (err) {
    return setStructured(stored.id, null, err instanceof Error ? err.message : String(err));
  }
}
