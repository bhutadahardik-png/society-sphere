/** The data this screen is showing. The real copy lives in the database (see server/). */
import { useSyncExternalStore } from 'react';
import type { Database } from '../types';

export const COLLECTIONS = ['users', 'flats', 'residents', 'family', 'bills', 'payments', 'complaints', 'visitors', 'expenses', 'notices', 'notifications', 'bookings', 'polls', 'parking', 'documents'] as const;

/** "me" holds the signed-in person and is never stored. */
export const emptyDb = () => Object.fromEntries([...COLLECTIONS, 'me'].map((c) => [c, []])) as unknown as Database;

let db = emptyDb();
const listeners = new Set<() => void>();

export const getDb = () => db;

export function setDb(next: Database) {
  db = next;
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useDb = () => useSyncExternalStore(subscribe, getDb, getDb);
