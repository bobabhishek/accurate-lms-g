'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DEMO_PASSWORD, type PublicAccountUser } from './lms-accounts';

export { DEMO_PASSWORD };

export type Role = 'learner' | 'admin' | 'tutor' | null;

export function normalizeRole(rawRole?: string | null): Role {
  if (rawRole === 'learner') return 'learner';
  if (rawRole === 'tutor') return 'tutor';
  if (rawRole === 'admin' || rawRole === 'manager') return 'admin';
  return null;
}

export type AuthUser = PublicAccountUser;

export type LoginResult =
  | { ok: true; role: NonNullable<Role>; redirectTo: '/dashboard' | '/manager' | '/tutor' }
  | { ok: false; error: string };

export type LoginOptions = {
  redirectTo?: string | null;
};

type AuthState = {
  role: Role;
  name: string | null;
  user: AuthUser | null;
  isHydrated: boolean;
  loginWithCredentials: (
    identifier: string,
    password: string,
    options?: LoginOptions,
  ) => Promise<LoginResult>;
  registerLearner: (
    name: string,
    email: string,
    password: string,
    options?: LoginOptions,
  ) => Promise<LoginResult>;
  syncUser: (nextUser: AuthUser) => void;
  logout: () => Promise<void>;
};

const STORAGE_KEY = 'acqe_auth_session';

export function getDashboardPath(role: NonNullable<Role>): '/dashboard' | '/manager' | '/tutor' {
  if (role === 'learner') return '/dashboard';
  if (role === 'tutor') return '/tutor';
  return '/manager';
}

const AuthContext = createContext<AuthState>({
  role: null,
  name: null,
  user: null,
  isHydrated: false,
  loginWithCredentials: async () => ({ ok: false, error: 'AuthProvider not initialized.' }),
  registerLearner: async () => ({ ok: false, error: 'AuthProvider not initialized.' }),
  syncUser: () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        const res = await fetch('/api/lms/session', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { user?: AuthUser | null };
          if (active && data.user) {
            setUser(data.user);
            try {
              window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ userId: data.user.id }));
            } catch {
              // Ignore storage write errors.
            }
          } else if (active) {
            setUser(null);
            try {
              window.localStorage.removeItem(STORAGE_KEY);
            } catch {
              // Ignore storage errors.
            }
          }
        }
      } catch {
        // Keep unauthenticated on network failure.
      } finally {
        if (active) setIsHydrated(true);
      }
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const syncUser = useCallback((nextUser: AuthUser) => {
    setUser((prev) => {
      if (
        prev &&
        prev.id === nextUser.id &&
        prev.role === nextUser.role &&
        JSON.stringify(prev.assignedCourseIds ?? []) === JSON.stringify(nextUser.assignedCourseIds ?? []) &&
        JSON.stringify(prev.enrolledCourseIds ?? []) === JSON.stringify(nextUser.enrolledCourseIds ?? [])
      ) {
        return prev;
      }
      return nextUser;
    });
  }, []);

  const loginWithCredentials = useCallback(
    async (
      identifier: string,
      password: string,
      options?: LoginOptions,
    ): Promise<LoginResult> => {
      const normalized = identifier.trim().toLowerCase();
      if (!normalized || !password) {
        return { ok: false, error: 'Please enter both your email/username and password.' };
      }

      try {
        const res = await fetch('/api/lms/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'login', identifier: normalized, password }),
        });
        const data = (await res.json()) as { user?: AuthUser; error?: string };
        if (!res.ok || !data.user) {
          return {
            ok: false,
            error: data.error || 'Invalid email/username or password. Please try again.',
          };
        }

        setUser(data.user);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ userId: data.user.id }));
        } catch {
          // Ignore storage write errors.
        }

        const defaultPath = getDashboardPath(data.user.role);
        if (options?.redirectTo !== null) {
          router.push(options?.redirectTo ?? defaultPath);
        }
        return { ok: true, role: data.user.role, redirectTo: defaultPath };
      } catch {
        return { ok: false, error: 'Unable to reach authentication server. Please try again.' };
      }
    },
    [router],
  );

  const registerLearner = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      options?: LoginOptions,
    ): Promise<LoginResult> => {
      const trimmedName = name.trim();
      const normalizedEmail = email.trim().toLowerCase();

      if (!trimmedName || trimmedName.length < 2) {
        return { ok: false, error: 'Please enter your full name.' };
      }
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (!password || password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters long.' };
      }

      try {
        const res = await fetch('/api/lms/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'register',
            name: trimmedName,
            email: normalizedEmail,
            password,
          }),
        });
        const data = (await res.json()) as { user?: AuthUser; error?: string };
        if (!res.ok || !data.user) {
          return {
            ok: false,
            error: data.error || 'Unable to create account. Please try again.',
          };
        }

        setUser(data.user);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ userId: data.user.id }));
        } catch {
          // Ignore storage write errors.
        }

        const defaultPath = getDashboardPath(data.user.role);
        if (options?.redirectTo !== null) {
          router.push(options?.redirectTo ?? defaultPath);
        }
        return { ok: true, role: data.user.role, redirectTo: defaultPath };
      } catch {
        return { ok: false, error: 'Unable to reach authentication server. Please try again.' };
      }
    },
    [router],
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/lms/session', { method: 'DELETE' });
    } catch {
      // Ignore network errors during logout.
    }
    setUser(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors.
    }
    router.push('/');
  }, [router]);

  const value = useMemo<AuthState>(
    () => ({
      role: user?.role ?? null,
      name: user?.name ?? null,
      user,
      isHydrated,
      loginWithCredentials,
      registerLearner,
      syncUser,
      logout,
    }),
    [user, isHydrated, loginWithCredentials, registerLearner, syncUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
