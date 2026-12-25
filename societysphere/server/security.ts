import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`;
}
export function checkPassword(password: string, stored: string) {
  const [salt] = String(stored).split(':');
  const a = Buffer.from(hashPassword(password, salt));
  const b = Buffer.from(String(stored));
  return a.length === b.length && timingSafeEqual(a, b);
}
export const newToken = () => randomBytes(32).toString('hex');
/** Only the hash of a session token is stored. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const strongPassword = (p: unknown): p is string => typeof p === 'string' && p.length >= 8 && /[A-Z]/.test(p) && /\d/.test(p);
