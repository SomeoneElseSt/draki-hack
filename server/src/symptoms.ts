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
    symptom: { type: "string", description: "Short name of the main symptom, lowercase, e.g. 'headache'." },
    bodyArea: { type: ["string", "null"], description: "Body area if stated or obvious, else null." },
    duration: { type: ["string", "null"], description: "How long it has lasted, as described, else null." },
    severity: { type: ["integer", "null"], minimum: 1, maximum: 10, description: "1 mild to 10 worst, only if stated or clearly implied." },
    summary: { type: "string", description: "One neutral sentence restating what the user reported." },
  },
};

const STRUCTURE_PROMPT = `You turn a person's own description of a symptom into structured fields.
Only restate what they said. Do not diagnose, name conditions, or give medical advice.
Use null for anything not stated or clearly implied.`;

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
