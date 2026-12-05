import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { SymptomEntry } from '../types/symptom';

const STORAGE_KEY = 'heally.symptoms.v1';

let entries: SymptomEntry[] = [];
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function hydrate() {
  if (hydrated) return;
  hydrated = true;
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) return;
  entries = parsed;
  emit();
}

function persist() {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

export async function addSymptom(entry: SymptomEntry) {
  await hydrate();
  entries = [entry, ...entries];
  emit();
  persist();
}

export async function updateSymptom(id: string, patch: Partial<SymptomEntry>) {
  await hydrate();
  entries = entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry));
  emit();
  persist();
}

export async function clearSymptoms() {
  entries = [];
  emit();
  persist();
}

export function useSymptoms(): SymptomEntry[] {
  if (!hydrated) hydrate();
  return useSyncExternalStore(subscribe, () => entries);
}

export function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
