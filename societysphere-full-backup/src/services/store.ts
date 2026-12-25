/** In-browser mock store. Replace this file and api.ts to connect a real backend. */
import { useSyncExternalStore } from 'react';
import { createSeed } from '../mock-data/seed';
import type { Database } from '../types';

const KEY = 'ss.db.v1';
const storage = typeof localStorage === 'undefined' ? null : localStorage;

function load(): Database {
  try {
    const saved = storage?.getItem(KEY);
    if (saved) return JSON.parse(saved) as Database;
  } catch { /* corrupted demo data: start again */ }
  return createSeed();
}

let db = load();
const listeners = new Set<() => void>();

export const getDb = () => db;

export function setDb(next: Database) {
  db = next;
  try {
    storage?.setItem(KEY, JSON.stringify(db));
  } catch { /* storage full (large photos): keep working in memory */ }
  listeners.forEach((l) => l());
}

export const resetDb = () => setDb(createSeed());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useDb = () => useSyncExternalStore(subscribe, getDb, getDb);

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { db = load(); listeners.forEach((l) => l()); }
  });
}
