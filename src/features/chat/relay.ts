// Thin client for the relay (server/). The relay holds the TrustedRouter and
// context.dev keys; nothing secret is ever read by the app bundle.
import { CommunityReport } from '../../types/symptom';

const RELAY_URL = process.env.EXPO_PUBLIC_RELAY_URL;

export const isRelayConfigured = Boolean(RELAY_URL);

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export type ChatReply = {
  reply: string;
  summary?: string;
  reports?: CommunityReport[];
};

async function post<T>(path: string, body: unknown): Promise<T> {
  if (!RELAY_URL) throw new Error('Relay not configured (EXPO_PUBLIC_RELAY_URL)');
  const response = await fetch(`${RELAY_URL.replace(/\/$/, '')}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Relay ${path} failed (${response.status}): ${detail.slice(0, 200)}`);
  }
  return (await response.json()) as T;
}

export function sendChat(messages: ChatMessage[], symptomsText: string[]): Promise<ChatReply> {
  return post<ChatReply>('/chat', { messages, symptoms: symptomsText });
}

export function fetchCommunityReports(summary: string): Promise<{ reports: CommunityReport[] }> {
  return post<{ reports: CommunityReport[] }>('/enrich', { summary });
}

export async function transcribeAudio(uri: string): Promise<{ text: string }> {
  if (!RELAY_URL) throw new Error('Relay not configured (EXPO_PUBLIC_RELAY_URL)');
  const form = new FormData();
  form.append('file', { uri, name: 'capture.m4a', type: 'audio/m4a' } as unknown as Blob);
  const response = await fetch(`${RELAY_URL.replace(/\/$/, '')}/transcribe`, { method: 'POST', body: form });
  if (!response.ok) throw new Error(`Transcription failed (${response.status})`);
  return (await response.json()) as { text: string };
}
