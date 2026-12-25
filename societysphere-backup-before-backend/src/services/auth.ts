/** FRONTEND DEMONSTRATION ONLY. Passwords are compared in the browser; this is not security. */
import type { User } from '../types';
import { create, notify } from './api';
import { getDb } from './store';

const SESSION = 'ss.session';
const wait = () => new Promise((r) => setTimeout(r, import.meta.env.MODE === 'test' ? 0 : 150));
const users = () => getDb().users as unknown as User[];

export async function login(identifier: string, password: string, remember: boolean): Promise<User> {
  await wait();
  const id = identifier.trim().toLowerCase();
  const user = users().find((u) => (u.email.toLowerCase() === id || u.email.split('@')[0].toLowerCase() === id) && u.password === password);
  if (!user) throw new Error('invalidLogin');
  if (user.status === 'pending') throw new Error('pendingAccount');
  if (user.status === 'inactive') throw new Error('inactiveAccount');
  logout();
  sessionStorage.setItem(SESSION, user.id);
  if (remember) localStorage.setItem(SESSION, user.id);
  return user;
}

export function logout() {
  localStorage.removeItem(SESSION);
  sessionStorage.removeItem(SESSION);
}

export function currentUser(): User | null {
  const id = sessionStorage.getItem(SESSION) ?? localStorage.getItem(SESSION);
  return users().find((u) => u.id === id && u.status === 'active') ?? null;
}

export async function register(data: Omit<User, 'id' | 'status'> & Record<string, unknown>) {
  await wait();
  if (users().some((u) => u.email.toLowerCase() === data.email.toLowerCase())) throw new Error('emailTaken');
  await create('users', { ...data, status: 'pending' });
  notify('secretary', 'newRegistration', 'residents');
}
