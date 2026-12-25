/** Talks to the server and keeps this tab's copy of the data up to date. */
import type { Database } from '../types';
import { emptyDb, setDb } from './store';

const SESSION = 'ss.session';
let version = '';

export const token = () => sessionStorage.getItem(SESSION) ?? localStorage.getItem(SESSION);
export function saveToken(value: string, remember: boolean) {
  clearSession();
  sessionStorage.setItem(SESSION, value);
  if (remember) localStorage.setItem(SESSION, value);
}
export function clearSession() {
  localStorage.removeItem(SESSION);
  sessionStorage.removeItem(SESSION);
  version = '';
}

export function apply(state: { db: Database; version: string }) {
  version = state.version;
  setDb({ ...emptyDb(), ...state.db });
}

export async function request<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(token() && { Authorization: `Bearer ${token()}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('offline');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'generic');
  return data as T;
}

export async function rpc<T = void>(fn: string, ...args: unknown[]): Promise<T> {
  const data = await request<{ result: T; state: { db: Database; version: string } }>('rpc', { fn, args });
  apply(data.state);
  return data.result;
}

/** Fetches other people's changes. Answers quickly with nothing when there are none. */
export async function refresh() {
  if (!token()) return;
  try {
    const data = await request<{ same?: boolean; db: Database; version: string }>(`state?v=${encodeURIComponent(version)}`);
    if (!data.same) apply(data);
  } catch (error) {
    // The session has ended (logged out elsewhere, or the account was switched off).
    if ((error as Error).message === 'signedOut') {
      clearSession();
      setDb(emptyDb());
    }
  }
}
