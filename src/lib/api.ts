import { fetch as expoFetch } from 'expo/fetch';
import { File } from 'expo-file-system';

// Client for the Heally API in server/. Shapes mirror server/README.md.

// Phone reaches the dev Mac over LAN; set EXPO_PUBLIC_API_URL to override.
// The server renders dates in the prompt in this zone.
const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.0.123:8787';

export type SymptomSource = 'app' | 'voice' | 'watch' | 'chat';

export type StructuredSymptom = {
  symptom: string;
  bodyArea: string | null;
  duration: string | null;
  severity: number | null;
  summary: string;
};

export type Symptom = {
  id: string;
  text: string;
  source: SymptomSource;
  at: string;
  createdAt: string;
  severity: number | null;
  structured: StructuredSymptom | null;
  structureError: string | null;
};

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  const response = await fetch(`${API_URL}${path}`, init).catch(() => null);
  if (!response) return { ok: false, error: `Can't reach the Heally server at ${API_URL}` };

  const body = await response.json().catch(() => null);
  if (!response.ok) return { ok: false, error: body?.error ?? `Server error ${response.status}` };
  return { ok: true, data: body as T };
}

// Expo's fetch drops React Native's { uri, name, type } form parts, so the upload "fails to reach" the
// server; expo-file-system's File is a real Blob that expo/fetch streams from disk.
async function uploadAudio<T>(path: string, fileUri: string, fields: Record<string, string> = {}): Promise<ApiResult<T>> {
  const form = new FormData();
  form.append('file', new File(fileUri));
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  const response = await expoFetch(`${API_URL}${path}`, { method: 'POST', body: form }).catch((error: unknown) => {
    console.warn('[upload]', path, error);
    return null;
  });
  if (!response) return { ok: false, error: `Can't reach the Heally server at ${API_URL}` };
  const body = await response.json().catch(() => null);
  if (!response.ok) return { ok: false, error: body?.error ?? `Server error ${response.status}` };
  return { ok: true, data: body as T };
}

export async function listSymptoms(limit = 200): Promise<ApiResult<Symptom[]>> {
  const result = await request<{ symptoms: Symptom[] }>(`/symptoms?limit=${limit}`);
  if (!result.ok) return result;
  return { ok: true, data: result.data.symptoms };
}

export function symptomTitle(symptom: Symptom): string {
  return symptom.structured?.symptom ?? symptom.text;
}

export function symptomSeverity(symptom: Symptom): number | null {
  return symptom.severity ?? symptom.structured?.severity ?? null;
}

export type Health = { ok: boolean; chatModel: string; transcribeModel: string; keyConfigured: boolean };

export function getHealth(): Promise<ApiResult<Health>> {
  return request<Health>('/health');
}

export function createSymptom(text: string, severity: number | null): Promise<ApiResult<Symptom>> {
  return request<Symptom>('/symptoms', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, source: 'app', ...(severity ? { severity } : {}) }),
  });
}

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export function sendChat(messages: ChatMessage[]): Promise<ApiResult<{ reply: string; logged: Symptom | null }>> {
  return request('/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages, timeZone: TIME_ZONE }),
  });
}

// Transcription only: the caller decides whether the text becomes a log.
export function transcribe(fileUri: string): Promise<ApiResult<{ text: string }>> {
  return uploadAudio('/transcribe', fileUri);
}

export type EnrichmentSource = { title: string; url: string; site: string; kind: 'community' | 'clinical' };

export type Possibility = {
  label: string;
  why: string;
  whatHelped: string[];
  whatMadeWorse: string[];
  whenToSeeADoctor: string | null;
  sources: EnrichmentSource[];
};

export type Enrichment = {
  overview: string;
  possibilities: Possibility[];
  queries: string[];
  basedOn: string[];
  disclaimer: string;
  updatedAt: string;
};

export function latestEnrichment(): Promise<ApiResult<Enrichment>> {
  return request<Enrichment>('/enrich/latest');
}

export function runEnrichment(): Promise<ApiResult<Enrichment>> {
  return request<Enrichment>('/enrich', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ timeZone: TIME_ZONE }),
  });
}

export function getSymptom(id: string): Promise<ApiResult<Symptom>> {
  return request<Symptom>(`/symptoms/${id}`);
}

export type CommunitySource = { title: string; url: string; site: string };

/** What people online said about one symptom. summary cites sources inline as [1], [2], … (1-based). */
export type CommunitySummary = { summary: string; sources: CommunitySource[]; updatedAt: string };

export function cachedCommunitySummary(id: string): Promise<ApiResult<CommunitySummary>> {
  return request<CommunitySummary>(`/symptoms/${id}/enrich`);
}

export function searchCommunity(id: string): Promise<ApiResult<CommunitySummary>> {
  return request<CommunitySummary>(`/symptoms/${id}/enrich`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ timeZone: TIME_ZONE }),
  });
}

export type DailyVitals = {
  date: string;
  steps: number | null;
  restingHeartRate: number | null;
  sleepSeconds: number | null;
  source: string;
  updatedAt: string;
};

export function latestVitals(): Promise<ApiResult<DailyVitals & { lastSyncedAt: string }>> {
  return request('/vitals/latest');
}

export type VisitSummary = { id: string; at: string; createdAt: string; durationSeconds: number; title: string; summary: string };
export type VisitTurn = { speaker: string; text: string };
export type Visit = VisitSummary & { transcript: string; turns?: VisitTurn[] };

export function uploadVisit(fileUri: string, at: string): Promise<ApiResult<Visit>> {
  return uploadAudio('/visits', fileUri, { at });
}

export async function listVisits(): Promise<ApiResult<VisitSummary[]>> {
  const result = await request<{ visits: VisitSummary[] }>('/visits');
  return result.ok ? { ok: true, data: result.data.visits } : result;
}

export function getVisit(id: string): Promise<ApiResult<Visit>> {
  return request(`/visits/${id}`);
}
