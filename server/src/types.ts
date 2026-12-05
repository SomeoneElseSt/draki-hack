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

export type EnrichmentSource = {
  title: string;
  url: string;
  site: string;
  /** "community": people's own accounts (Reddit, Quora, forums); "clinical": a medical reference page. */
  kind: "community" | "clinical";
};

/** What people with similar symptoms reported online. Never a diagnosis. */
export type Enrichment = {
  overview: string;
  possibilities: {
    /** What people with similar symptoms said it turned out to be, e.g. "Acid reflux (GERD)". */
    label: string;
    /** Why it was mentioned, in "people reported..." terms. */
    why: string;
    whatHelped: string[];
    whatMadeWorse: string[];
    /** When people said they saw a doctor, or null if the sources don't say. */
    whenToSeeADoctor: string | null;
    sources: EnrichmentSource[];
  }[];
  /** The generic queries sent to context.dev (no personal details). */
  queries: string[];
  /** IDs of the symptoms this was built from. */
  basedOn: string[];
  disclaimer: string;
  updatedAt: string;
};

/** Community search for one symptom. `summary` cites `sources` inline as [1], [2] (1-based). Never a diagnosis. */
export type SymptomEnrichment = {
  summary: string;
  sources: { title: string; url: string; site: string }[];
  /** The generic queries sent to context.dev (no personal details). */
  queries: string[];
  updatedAt: string;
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

export type VitalsSource = "shortcut";

/** One row per calendar day, from the daily Apple Health Shortcut. Null means Health had no value. */
export type Vitals = {
  /** YYYY-MM-DD, the day the numbers describe. Unique: a re-post replaces the row. */
  date: string;
  steps: number | null;
  restingHeartRate: number | null;
  sleepSeconds: number | null;
  source: VitalsSource;
  /** ISO 8601: when the server last stored this row. */
  updatedAt: string;
};

export type VitalsInput = Omit<Vitals, "updatedAt">;

/** A recorded doctor's appointment: transcribed, then summarised for the patient. */
export type Visit = {
  id: string;
  /** ISO 8601: when the visit happened (defaults to when it was uploaded). */
  at: string;
  /** ISO 8601: when the server stored it. */
  createdAt: string;
  /** Length of the recording, from the PCM byte length. */
  durationSeconds: number;
  /** e.g. "Visit with Dr. Lee about knee pain", or "Doctor visit" when no name is known. */
  title: string;
  /** Plain-text recap with short labelled sections; only what was said in the visit. */
  summary: string;
  /** Full speech-to-text of the recording. */
  transcript: string;
  /**
   * The transcript split into speaker turns, in order, text verbatim. Speakers are "Person 1",
   * "Person 2"… or "Doctor" and "You" when that is clear from the content. Empty for visits stored
   * before diarization existed, or when labelling failed: show `transcript` then.
   */
  turns: VisitTurn[];
};

export type VisitTurn = { speaker: string; text: string };

/** What GET /visits returns: the row without the (long) transcript and turns. */
export type VisitListItem = Omit<Visit, "transcript" | "turns">;
