import type { AxiosRequestConfig } from 'axios';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, statusOf } from '../api/client';

export type User = { id: string; email: string; role: 'admin' | 'customer' };
type Session = { token: string; user: User; expiresAt: number };
type LoginResult = { token: string; user: User; expiresIn: number };
type SessionContextValue = {
  session: Session | null;
  signIn: (result: LoginResult) => void;
  signOut: () => void;
  request: <T>(config: AxiosRequestConfig) => Promise<T>;
};

const key = 'eventora.session';
const SessionContext = createContext<SessionContextValue | null>(null);

function readSession(): Session | null {
  try {
    const value: Partial<Session> | null = JSON.parse(
      sessionStorage.getItem(key) ?? 'null',
    );
    if (
      value &&
      typeof value.token === 'string' &&
      value.token.length > 0 &&
      typeof value.expiresAt === 'number' &&
      Number.isFinite(value.expiresAt) &&
      value.expiresAt > Date.now() &&
      typeof value.user?.id === 'string' &&
      typeof value.user.email === 'string' &&
      (value.user.role === 'admin' || value.user.role === 'customer')
    ) {
      return {
        token: value.token,
        user: value.user,
        expiresAt: value.expiresAt,
      };
    }
  } catch {
    // A corrupt or inaccessible cache is treated as signed out.
  }
  return null;
}

function persist(session: Session | null) {
  try {
    if (session) sessionStorage.setItem(key, JSON.stringify(session));
    else sessionStorage.removeItem(key);
  } catch {
    // The current page can still use its in-memory session.
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(readSession);
  const current = useRef(session);

  const update = useCallback((next: Session | null) => {
    current.current = next;
    persist(next);
    setSession(next);
  }, []);

  useEffect(() => {
    if (!session) {
      persist(null);
      return;
    }
    const timer = window.setTimeout(
      () => {
        if (current.current === session) update(null);
      },
      Math.max(0, session.expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [session, update]);

  const request = useCallback(
    async <T,>(config: AxiosRequestConfig) => {
      const active = current.current;
      if (!active || active.expiresAt <= Date.now()) {
        update(null);
        throw new Error('Session expired');
      }

      try {
        const { data } = await api.request<T>({
          ...config,
          headers: {
            ...config.headers,
            Authorization: `Bearer ${active.token}`,
          },
        });
        return data;
      } catch (error) {
        if (statusOf(error) === 401 && current.current === active) update(null);
        throw error;
      }
    },
    [update],
  );

  return (
    <SessionContext.Provider
      value={{
        session,
        request,
        signIn: ({ token, user, expiresIn }) =>
          update({ token, user, expiresAt: Date.now() + expiresIn * 1000 }),
        signOut: () => update(null),
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('SessionProvider is required');
  return session;
}
