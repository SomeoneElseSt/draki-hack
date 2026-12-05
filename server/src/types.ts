// Request and response shapes shared by the routes. The app's client should mirror these.

export type SymptomSource = "app" | "voice" | "watch" | "chat";

export type StructuredSymptom = {
  /** Short name of the symptom, e.g. "headache". */
  symptom: string;
  /** e.g. "head", "lower back"; null if not stated. */
  bodyArea: string | null;
  /** As described, e.g. "since this morning"; null if not stated. */
  duration: string | null;
  /** 1 (mild) to 10 (worst); null if not stated or inferable. */
  severity: number | null;
  /** One neutral sentence. Never a diagnosis. */
  summary: string;
};

export type Symptom = {
  id: string;
  text: string;
  source: SymptomSource;
  /** ISO 8601: when the symptom happened (defaults to when it was logged). */
  at: string;
  /** ISO 8601: when the server stored it. */
  createdAt: string;
  /** Severity the user gave explicitly, 1-10, if any. */
  severity: number | null;
  /** Filled by the LLM; null if structuring failed (see structureError). */
  structured: StructuredSymptom | null;
  structureError: string | null;
};
