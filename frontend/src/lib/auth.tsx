import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from './api';
import type { User } from './types';

const USER_KEY = 'booking.user';

interface AuthState {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw && tokenStore.get() ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readStoredUser);

  const logout = useCallback(() => {
    tokenStore.clear();
    try { localStorage.removeItem(USER_KEY); } catch { /* storage unavailable */ }
    setUser(null);
  }, []);

  // A 401 on any request (expired token) signs the user out.
  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  // Validate stored token against /api/auth/me on load so invalid/expired tokens log out cleanly.
  useEffect(() => {
    if (!tokenStore.get()) return;
    let cancelled = false;
    api.me()
      .then(({ user: fresh }) => {
        if (cancelled) return;
        try { localStorage.setItem(USER_KEY, JSON.stringify(fresh)); } catch { /* storage unavailable */ }
        setUser(fresh);
      })
      .catch(() => {
        if (!cancelled) logout();
      });
    return () => { cancelled = true; };
  }, [logout]);

  const login = useCallback(async (email: string, password: string) => {
    const { token, user } = await api.login(email, password);
    tokenStore.set(token);
    try { localStorage.setItem(USER_KEY, JSON.stringify(user)); } catch { /* storage unavailable */ }
    setUser(user);
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      await api.register(name, email, password);
      await login(email, password);
    },
    [login],
  );

  const value = useMemo(() => ({ user, login, register, logout }), [user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
