import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { refreshSession } from '@/services/http';
import { sessionStore } from '@/services/session';
import type { SessionUser } from '@/services/types';
import { useSession } from '@/hooks/useSession';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthContextValue {
  status: AuthStatus;
  user: SessionUser | null;
  login: (email: string, password: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const session = useSession();
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    let active = true;
    void refreshSession().then((token) => {
      if (!active) return;
      setStatus(token ? 'authenticated' : 'guest');
    });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<SessionUser> => {
    const result = await api.auth.login(email, password);
    sessionStore.set(result.accessToken, result.user);
    setStatus('authenticated');
    return result.user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await api.auth.logout();
    } catch {
      // Fail-safe: state client tetap dibersihkan walau jaringan gagal.
    } finally {
      sessionStore.clear();
      queryClient.clear();
      setStatus('guest');
    }
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user: session.user, login, logout }),
    [status, session.user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return context;
}
