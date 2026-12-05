// SQLite storage through Node's built-in node:sqlite, so the server has no native dependencies
// to compile on a VM.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { DB_PATH } from "./config.ts";
import type { Enrichment, StructuredSymptom, Symptom, SymptomEnrichment, SymptomSource } from "./types.ts";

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
`);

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
