/** In-browser mock store. Replace this file and api.ts to connect a real backend. */
import { useSyncExternalStore } from 'react';
import { createSeed } from '../mock-data/seed';
import type { Database } from '../types';

const KEY = 'ss.db.v3';
const storage = typeof localStorage === 'undefined' ? null : localStorage;

function load(): Database {
  try {
    const saved = storage?.getItem(KEY);
    if (saved) {
      const data = JSON.parse(saved) as Database;
      // Data saved before flats had an owner phone: fill it in without losing the user's changes.
      const seed = createSeed();
      // Data saved before these features existed: add their sample records.
      for (const k of ['bookings', 'polls', 'parking', 'documents'] as const) data[k] ??= seed[k];
      data.bookings.forEach((b) => { if (!b.occasion) Object.assign(b, { occasion: 'other', occasionOther: b.purpose }); });
      data.documents.forEach((d) => { d.status ??= 'approved'; });
      const phones = new Map(seed.flats.map((f) => [f.id, f.ownerPhone]));
      data.flats.forEach((f) => { f.ownerPhone ??= phones.get(f.id); });
      return data;
    }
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
