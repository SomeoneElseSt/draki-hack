// SQLite storage through Node's built-in node:sqlite, so the server has no native dependencies
// to compile on a VM.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { DB_PATH } from "./config.ts";
import type { Enrichment, StructuredSymptom, Symptom, SymptomEnrichment, SymptomSource, Visit, VisitListItem, VisitTurn, Vitals, VitalsInput, VitalsSource } from "./types.ts";

if (DB_PATH !== ":memory:") mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS symptoms (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    source TEXT NOT NULL,
    at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    severity INTEGER,
    structured TEXT,
    structure_error TEXT
  );
  CREATE INDEX IF NOT EXISTS symptoms_at ON symptoms (at DESC);
  CREATE TABLE IF NOT EXISTS enrichments (
    created_at TEXT NOT NULL,
    result TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS symptom_enrichments (
    symptom_id TEXT PRIMARY KEY,
    result TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS visits (
    id TEXT PRIMARY KEY,
    at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    transcript TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS visits_at ON visits (at DESC);
  CREATE TABLE IF NOT EXISTS vitals (
    date TEXT PRIMARY KEY,
    steps REAL,
    resting_heart_rate REAL,
    sleep_seconds REAL,
    source TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

// Speaker turns were added after visits; older databases get the column, NULL for existing rows.
if (!(db.prepare("PRAGMA table_info(visits)").all() as { name: string }[]).some((c) => c.name === "turns")) {
  db.exec("ALTER TABLE visits ADD COLUMN turns TEXT");
}

type Row = {
  id: string;
  text: string;
  source: string;
  at: string;
  created_at: string;
  severity: number | null;
  structured: string | null;
  structure_error: string | null;
};

function fromRow(r: Row): Symptom {
  return {
    id: r.id,
    text: r.text,
    source: r.source as SymptomSource,
    at: r.at,
    createdAt: r.created_at,
    severity: r.severity,
    structured: r.structured ? (JSON.parse(r.structured) as StructuredSymptom) : null,
    structureError: r.structure_error,
  };
}

export function insertSymptom(input: { text: string; source: SymptomSource; at?: string; severity?: number | null }): Symptom {
  const now = new Date().toISOString();
  const id = randomUUID();
  db.prepare(
    "INSERT INTO symptoms (id, text, source, at, created_at, severity) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(id, input.text, input.source, input.at ?? now, now, input.severity ?? null);
  return getSymptom(id)!;
}

export function setStructured(id: string, structured: StructuredSymptom | null, error: string | null): Symptom {
  db.prepare("UPDATE symptoms SET structured = ?, structure_error = ? WHERE id = ?").run(
    structured ? JSON.stringify(structured) : null,
    error,
    id,
  );
  return getSymptom(id)!;
}

export function getSymptom(id: string): Symptom | undefined {
  const row = db.prepare("SELECT * FROM symptoms WHERE id = ?").get(id) as Row | undefined;
  return row && fromRow(row);
}

export function listSymptoms(limit = 50): Symptom[] {
  const rows = db.prepare("SELECT * FROM symptoms ORDER BY at DESC, created_at DESC LIMIT ?").all(limit) as Row[];
  return rows.map(fromRow);
}

/** Every symptom, newest first: /chat gives the model the full history, not just the last N. */
export function listAllSymptoms(): Symptom[] {
  const rows = db.prepare("SELECT * FROM symptoms ORDER BY at DESC, created_at DESC").all() as Row[];
  return rows.map(fromRow);
}

/** Keeps only the newest enrichment: the Home tab shows one overview at a time. */
export function saveEnrichment(result: Enrichment): void {
  db.exec("DELETE FROM enrichments");
  db.prepare("INSERT INTO enrichments (created_at, result) VALUES (?, ?)").run(result.updatedAt, JSON.stringify(result));
}

export function latestEnrichment(): Enrichment | undefined {
  const row = db.prepare("SELECT result FROM enrichments ORDER BY created_at DESC LIMIT 1").get() as { result: string } | undefined;
  return row && (JSON.parse(row.result) as Enrichment);
}

/** Newest createdAt across symptoms, to tell whether enrichment is stale. */
export function latestSymptomChange(): string | null {
  const row = db.prepare("SELECT MAX(created_at) AS t FROM symptoms").get() as { t: string | null };
  return row.t;
}

/** One cached community search per symptom; running it again replaces the old result. */
export function saveSymptomEnrichment(symptomId: string, result: SymptomEnrichment): void {
  db.prepare("INSERT OR REPLACE INTO symptom_enrichments (symptom_id, result) VALUES (?, ?)").run(symptomId, JSON.stringify(result));
}

export function getSymptomEnrichment(symptomId: string): SymptomEnrichment | undefined {
  const row = db.prepare("SELECT result FROM symptom_enrichments WHERE symptom_id = ?").get(symptomId) as { result: string } | undefined;
  return row && (JSON.parse(row.result) as SymptomEnrichment);
}

export function deleteSymptom(id: string): boolean {
  db.prepare("DELETE FROM symptom_enrichments WHERE symptom_id = ?").run(id);
  return Number(db.prepare("DELETE FROM symptoms WHERE id = ?").run(id).changes) > 0;
}

type VitalsRow = {
  date: string;
  steps: number | null;
  resting_heart_rate: number | null;
  sleep_seconds: number | null;
  source: string;
  updated_at: string;
};

function vitalsFromRow(r: VitalsRow): Vitals {
  return {
    date: r.date,
    steps: r.steps,
    restingHeartRate: r.resting_heart_rate,
    sleepSeconds: r.sleep_seconds,
    source: r.source as VitalsSource,
    updatedAt: r.updated_at,
  };
}

/** One row per day: posting a date again replaces that day's row. */
export function upsertVitals(input: VitalsInput): Vitals {
  db.prepare(
    "INSERT OR REPLACE INTO vitals (date, steps, resting_heart_rate, sleep_seconds, source, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(input.date, input.steps, input.restingHeartRate, input.sleepSeconds, input.source, new Date().toISOString());
  return getVitals(input.date)!;
}

export function getVitals(date: string): Vitals | undefined {
  const row = db.prepare("SELECT * FROM vitals WHERE date = ?").get(date) as VitalsRow | undefined;
  return row && vitalsFromRow(row);
}

/** Rows from the last `days` calendar days (UTC), newest first. */
export function listVitals(days: number): Vitals[] {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const rows = db.prepare("SELECT * FROM vitals WHERE date >= ? ORDER BY date DESC").all(cutoff) as VitalsRow[];
  return rows.map(vitalsFromRow);
}

/** The newest day, plus when anything was last synced (a back-filled older day can sync later). */
export function latestVitals(): { vitals: Vitals; lastSyncedAt: string } | undefined {
  const row = db.prepare("SELECT * FROM vitals ORDER BY date DESC LIMIT 1").get() as VitalsRow | undefined;
  if (!row) return undefined;
  const synced = db.prepare("SELECT MAX(updated_at) AS t FROM vitals").get() as { t: string };
  return { vitals: vitalsFromRow(row), lastSyncedAt: synced.t };
}

export function deleteVitals(date: string): boolean {
  return Number(db.prepare("DELETE FROM vitals WHERE date = ?").run(date).changes) > 0;
}

type VisitRow = {
  id: string;
  at: string;
  created_at: string;
  duration_seconds: number;
  title: string;
  summary: string;
  transcript: string;
  turns: string | null;
};

function parseTurns(raw: string | null): VisitTurn[] {
  if (!raw) return [];
  try {
    const turns = JSON.parse(raw);
    return Array.isArray(turns) ? turns : [];
  } catch {
    return [];
  }
}

function visitFromRow(r: VisitRow): Visit {
  return {
    id: r.id,
    at: r.at,
    createdAt: r.created_at,
    durationSeconds: r.duration_seconds,
    title: r.title,
    summary: r.summary,
    transcript: r.transcript,
    turns: parseTurns(r.turns),
  };
}

export function insertVisit(input: Omit<Visit, "id" | "createdAt">): Visit {
  const id = randomUUID();
  db.prepare(
    "INSERT INTO visits (id, at, created_at, duration_seconds, title, summary, transcript, turns) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(id, input.at, new Date().toISOString(), input.durationSeconds, input.title, input.summary, input.transcript, JSON.stringify(input.turns));
  return getVisit(id)!;
}

export function getVisit(id: string): Visit | undefined {
  const row = db.prepare("SELECT * FROM visits WHERE id = ?").get(id) as VisitRow | undefined;
  return row && visitFromRow(row);
}

/** Newest first, without the transcript so the list stays light. */
export function listVisits(limit = 50): VisitListItem[] {
  const rows = db
    .prepare("SELECT id, at, created_at, duration_seconds, title, summary FROM visits ORDER BY at DESC, created_at DESC LIMIT ?")
    .all(limit) as Omit<VisitRow, "transcript" | "turns">[];
  return rows.map((r) => ({
    id: r.id,
    at: r.at,
    createdAt: r.created_at,
    durationSeconds: r.duration_seconds,
    title: r.title,
    summary: r.summary,
  }));
}

export function deleteVisit(id: string): boolean {
  return Number(db.prepare("DELETE FROM visits WHERE id = ?").run(id).changes) > 0;
}
