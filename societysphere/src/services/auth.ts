import type { Database, User } from '../types';
import { apply, clearSession, request, saveToken, token } from './client';
import { emptyDb, getDb, setDb } from './store';

export async function login(identifier: string, password: string, remember: boolean): Promise<User> {
  const data = await request<{ token: string; user: User; state: { db: Database; version: string } }>('login', { identifier, password });
  saveToken(data.token, remember);
  apply(data.state);
  return data.user;
}

export function logout() {
  if (token()) void request('logout', {}).catch(() => {});
  clearSession();
  setDb(emptyDb());
}

export const currentUserId = () => (token() ? getDb().me?.[0]?.id ?? null : null);

export const register = (data: Record<string, unknown>) => request('register', data);

/** Asks whether a waiting registration has been answered. */
export const registrationStatus = (email: string, password: string) =>
  request<{ status: User['status']; remark?: string }>('registration', { email, password });
