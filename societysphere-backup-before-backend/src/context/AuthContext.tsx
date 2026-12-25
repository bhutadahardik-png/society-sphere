import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import * as auth from '../services/auth';
import { useDb } from '../services/store';
import type { User } from '../types';

interface AuthValue {
  user: User | null;
  login: (id: string, password: string, remember: boolean) => Promise<User>;
  logout: () => void;
}
const Ctx = createContext<AuthValue>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [id, setId] = useState(() => auth.currentUser()?.id ?? null);
  const user = useMemo(() => (db.users.find((u) => u.id === id && u.status === 'active') as unknown as User) ?? null, [db.users, id]);
  const value: AuthValue = {
    user,
    login: async (identifier, password, remember) => {
      const u = await auth.login(identifier, password, remember);
      setId(u.id);
      return u;
    },
    logout: () => {
      // Forget the last reminder, so the next login shows it straight away.
      if (id) { localStorage.removeItem(`ss_remind_${id}`); localStorage.removeItem(`ss_seen_${id}`); }
      auth.logout();
      setId(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
