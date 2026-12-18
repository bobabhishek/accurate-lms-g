'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { students } from './data';

export type Role = 'learner' | 'manager' | null;
export type CommunityAccessRole = 'learner' | 'manager' | 'admin';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  username: string;
  role: NonNullable<Role>;
  communityRole: CommunityAccessRole;
  title: string;
  avatar: string;
  studentId?: string;
  enrolledCourseIds?: string[];
};

type DemoAccount = AuthUser & {
  password: string;
};

export type LoginResult =
  | { ok: true; role: NonNullable<Role>; redirectTo: '/dashboard' | '/manager' }
  | { ok: false; error: string };

export type LoginOptions = {
  redirectTo?: string | null;
};

type AuthState = {
  role: Role;
  name: string | null;
  user: AuthUser | null;
  isHydrated: boolean;
  loginWithCredentials: (identifier: string, password: string, options?: LoginOptions) => LoginResult;
  registerLearner: (name: string, email: string, password: string, options?: LoginOptions) => LoginResult;
  logout: () => void;
};

const STORAGE_KEY = 'acqe_auth_session';
const REGISTERED_USERS_KEY = 'acqe_registered_users_v1';
const SESSION_COOKIE_NAME = 'acqe_session';
const USER_COOKIE_NAME = 'acqe_user';
export const DEMO_PASSWORD = 'Accurate@2026';

function setSessionCookie(user: AuthUser) {
  if (typeof document === 'undefined') return;
  document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(user.role)}; path=/; SameSite=Lax`;
  const cookiePayload = JSON.stringify({
    id: user.id,
    name: user.name,
    avatar: user.avatar,
    role: user.role,
    communityRole: user.communityRole,
    title: user.title,
  });
  document.cookie = `${USER_COOKIE_NAME}=${encodeURIComponent(cookiePayload)}; path=/; SameSite=Lax`;
  void fetch('/api/courses/identity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: user.email }),
  }).catch(() => undefined);
}

function clearSessionCookie() {
  if (typeof document === 'undefined') return;
  document.cookie = `${SESSION_COOKIE_NAME}=; path=/; Max-Age=0; SameSite=Lax`;
  document.cookie = `${USER_COOKIE_NAME}=; path=/; Max-Age=0; SameSite=Lax`;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  ...students.map((student) => ({
    id: student.id,
    name: student.name,
    email: student.email,
    username: student.email.split('@')[0],
    role: 'learner' as const,
    communityRole: 'learner' as const,
    title: student.role,
    avatar: student.avatar,
    studentId: student.id,
    password: DEMO_PASSWORD,
  })),
  {
    id: 'rajesh-kapoor',
    name: 'Rajesh Kapoor',
    email: 'rajesh.kapoor@accurategauging.com',
    username: 'rajesh.kapoor',
    role: 'manager',
    communityRole: 'manager',
    title: 'Executive Lead',
    avatar: 'RK',
    password: DEMO_PASSWORD,
  },
  {
    id: 'bhakti-deshmukh',
    name: 'Bhakti Deshmukh',
    email: 'instructor@accurategauging.com',
    username: 'instructor',
    role: 'manager',
    communityRole: 'manager',
    title: 'Lead GD&T Instructor',
    avatar: 'BD',
    password: DEMO_PASSWORD,
  },
  {
    id: 'admin-acqe',
    name: 'Academy Admin',
    email: 'admin@accurategauging.com',
    username: 'admin',
    role: 'manager',
    communityRole: 'admin',
    title: 'Community & LMS Admin',
    avatar: 'AA',
    password: DEMO_PASSWORD,
  },
];

export function getDashboardPath(role: NonNullable<Role>): '/dashboard' | '/manager' {
  return role === 'learner' ? '/dashboard' : '/manager';
}

function toPublicUser(account: DemoAccount): AuthUser {
  const communityRole: CommunityAccessRole =
    account.communityRole ?? (account.role === 'manager' ? 'manager' : 'learner');
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    username: account.username,
    role: account.role,
    communityRole,
    title: account.title,
    avatar: account.avatar,
    studentId: account.studentId,
    enrolledCourseIds: account.enrolledCourseIds ?? (account.role === 'learner' ? ['gdt-fundamentals'] : undefined),
  };
}

function readRegisteredAccounts(): DemoAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REGISTERED_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DemoAccount[]) : [];
  } catch {
    return [];
  }
}

function saveRegisteredAccounts(accounts: DemoAccount[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage write errors in restricted browsing contexts.
  }
}

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AuthContext = createContext<AuthState>({
  role: null,
  name: null,
  user: null,
  isHydrated: false,
  loginWithCredentials: () => ({ ok: false, error: 'AuthProvider not initialized.' }),
  registerLearner: () => ({ ok: false, error: 'AuthProvider not initialized.' }),
  logout: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const router = useRouter();

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { userId?: string };
        const allAccounts = [...DEMO_ACCOUNTS, ...readRegisteredAccounts()];
        const matched = allAccounts.find((account) => account.id === parsed.userId);
        if (matched) {
          const publicUser = toPublicUser(matched);
          setUser(publicUser);
          setSessionCookie(publicUser);
        } else {
          clearSessionCookie();
        }
      } else {
        clearSessionCookie();
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    } finally {
      setIsHydrated(true);
    }
  }, []);

  const loginWithCredentials = useCallback(
    (identifier: string, password: string, options?: LoginOptions): LoginResult => {
      const normalized = identifier.trim().toLowerCase();
      if (!normalized || !password) {
        return { ok: false, error: 'Please enter both your email/username and password.' };
      }

      const allAccounts = [...DEMO_ACCOUNTS, ...readRegisteredAccounts()];
      const matched = allAccounts.find(
        (account) =>
          account.email.toLowerCase() === normalized ||
          account.username.toLowerCase() === normalized,
      );

      if (!matched || matched.password !== password) {
        return { ok: false, error: 'Invalid email/username or password. Please try again.' };
      }

      const publicUser = toPublicUser(matched);
      setSessionCookie(publicUser);
      setUser(publicUser);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ userId: publicUser.id }));
      } catch {
        // Ignore storage write errors in restricted browsing contexts.
      }

      const defaultPath = getDashboardPath(publicUser.role);
      if (options?.redirectTo !== null) {
        router.push(options?.redirectTo ?? defaultPath);
      }
      return { ok: true, role: publicUser.role, redirectTo: defaultPath };
    },
    [router],
  );

  const registerLearner = useCallback(
    (name: string, email: string, password: string, options?: LoginOptions): LoginResult => {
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

      const registered = readRegisteredAccounts();
      const allAccounts = [...DEMO_ACCOUNTS, ...registered];
      const duplicate = allAccounts.some(
        (account) => account.email.toLowerCase() === normalizedEmail,
      );
      if (duplicate) {
        return {
          ok: false,
          error: 'An account with this email already exists. Please sign in instead.',
        };
      }

      const newAccount: DemoAccount = {
        id: `reg-${Date.now()}`,
        name: trimmedName,
        email: normalizedEmail,
        username: normalizedEmail.split('@')[0],
        role: 'learner',
        communityRole: 'learner',
        title: 'Learner',
        avatar: computeInitials(trimmedName),
        enrolledCourseIds: ['gdt-fundamentals'],
        password,
      };

      saveRegisteredAccounts([...registered, newAccount]);

      const publicUser = toPublicUser(newAccount);
      setSessionCookie(publicUser);
      setUser(publicUser);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ userId: publicUser.id }));
      } catch {
        // Ignore storage write errors in restricted browsing contexts.
      }

      const defaultPath = getDashboardPath(publicUser.role);
      if (options?.redirectTo !== null) {
        router.push(options?.redirectTo ?? defaultPath);
      }
      return { ok: true, role: publicUser.role, redirectTo: defaultPath };
    },
    [router],
  );

  const logout = useCallback(() => {
    clearSessionCookie();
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
      logout,
    }),
    [user, isHydrated, loginWithCredentials, registerLearner, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
