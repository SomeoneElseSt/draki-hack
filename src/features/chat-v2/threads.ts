import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { ChatMessage, Symptom } from '../../lib/api';

export type Turn = ChatMessage & { id: string; at?: string; logged?: Symptom | null; failed?: boolean };

export type Thread = { id: string; title: string; updatedAt: string; turns: Turn[] };

const STORAGE_KEY = 'heally.chat.threads';

export function newThreadId(): string {
  return `t${Date.now()}`;
}

function titleFor(turns: Turn[]): string {
  const firstQuestion = turns.find((turn) => turn.role === 'user');
  return firstQuestion ? firstQuestion.content : 'New chat';
}

// Threads live only on this phone; the server's /chat is stateless.
export function useThreads() {
  const [threads, setThreads] = useState<Thread[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (!stored) return;
      setThreads(JSON.parse(stored) as Thread[]);
    });
  }, []);

  const saveThread = useCallback((id: string, turns: Turn[]) => {
    if (turns.length === 0) return;
    setThreads((current) => {
      const updated: Thread = { id, title: titleFor(turns), updatedAt: new Date().toISOString(), turns };
      const next = [updated, ...current.filter((thread) => thread.id !== id)];
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { threads, saveThread };
}
