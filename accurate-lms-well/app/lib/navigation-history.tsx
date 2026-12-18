'use client';

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useAuth } from './auth-context';
import { catalogCourses } from './data';

const STORAGE_KEY = 'acqe_nav_history_v1';
const MAX_HISTORY = 30;

export function normalizePathname(pathname: string | null | undefined): string {
  if (!pathname || pathname === '/') return '/';
  const stripped = pathname.replace(/\/+$/, '');
  return stripped || '/';
}

function getPathnameFromUrl(url: string): string {
  const pathPart = url.split(/[?#]/)[0];
  return normalizePathname(pathPart);
}

function buildCanonicalUrl(
  pathname: string | null | undefined,
  searchParams: URLSearchParams | null,
  hash = '',
): string {
  const normPath = normalizePathname(pathname);
  const query = searchParams?.toString() ?? '';
  const cleanHash = hash === '#certificates' || hash === '#tracks' || hash === '#policies' ? hash : '';
  return `${normPath}${query ? `?${query}` : ''}${cleanHash}`;
}

export function getRouteBackLabel(href: string): string {
  const [pathAndQuery, hashPart] = href.split('#');
  const [rawPath, queryPart] = pathAndQuery.split('?');
  const path = normalizePathname(rawPath);

  if (path === '/') {
    return 'Back to course catalog';
  }
  if (path === '/dashboard') {
    return hashPart === 'certificates' ? 'Back to Certificates' : 'Back to My learning';
  }
  if (path === '/manager') {
    return 'Back to Talent overview';
  }
  if (path === '/manager/students') {
    return 'Back to Cohort roster';
  }
  if (path === '/manager/analytics') {
    return 'Back to Course quality';
  }
  if (path === '/manager/reports') {
    return 'Back to Policies & certs';
  }
  if (path === '/tutor') {
    return 'Back to Tutor overview';
  }
  if (path === '/tutor/courses') {
    return 'Back to My Courses';
  }
  if (path === '/tutor/students') {
    return 'Back to My Students';
  }
  if (path === '/tutor/engagement') {
    return 'Back to Engagement & Ratings';
  }
  if (path === '/courses/gdt-fundamentals') {
    return 'Back to GD&T Fundamentals';
  }
  if (path === '/courses/gdt-fundamentals/quizzes') {
    return 'Back to Assessments';
  }
  if (path === '/courses/gdt-fundamentals/checkout') {
    return 'Back to Checkout';
  }
  if (path.startsWith('/courses/gdt-fundamentals/lesson/')) {
    const ch = path.split('/').pop() ?? '';
    return ch ? `Back to Chapter ${ch}` : 'Back to lesson';
  }
  if (path.startsWith('/courses/')) {
    const slug = path.split('/').pop() ?? '';
    const found = catalogCourses.find((c) => c.id === slug);
    return found ? `Back to ${found.shortTitle}` : 'Back to course syllabus';
  }
  if (path === '/help') {
    return 'Back to Help & support';
  }
  if (path === '/screenshots') {
    return 'Back to Screenshots';
  }
  if (path === '/login') {
    return 'Back to Sign in';
  }
  void queryPart;
  return 'Back';
}

export type BackTargetOptions = {
  fallbackHref: string;
  fallbackLabel: string;
  skipPrefixes?: string[];
};

export type BackTarget = {
  href: string;
  label: string;
  historyIndex: number;
};

type NavigationHistoryContextValue = {
  historyStack: string[];
  currentUrl: string;
  getBackTarget: (options: BackTargetOptions) => BackTarget;
  popToIndex: (index: number) => void;
};

const NavigationHistoryContext = createContext<NavigationHistoryContextValue>({
  historyStack: [],
  currentUrl: '/',
  getBackTarget: ({ fallbackHref, fallbackLabel }) => ({
    href: fallbackHref,
    label: fallbackLabel,
    historyIndex: -1,
  }),
  popToIndex: () => {},
});

function readStoredHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string' && item.startsWith('/'));
    }
  } catch {
    // Ignore storage access errors.
  }
  return [];
}

function writeStoredHistory(stack: string[]) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stack));
  } catch {
    // Ignore storage write errors.
  }
}

function RouteTracker({
  onRouteChange,
}: {
  onRouteChange: (url: string) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const sync = () => {
      const hash = typeof window !== 'undefined' ? window.location.hash : '';
      const url = buildCanonicalUrl(pathname, searchParams, hash);
      onRouteChange(url);
    };
    sync();

    const onHashChange = () => sync();
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [pathname, searchParams, onRouteChange]);

  return null;
}

export function NavigationHistoryProvider({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();
  const [historyStack, setHistoryStack] = useState<string[]>([]);
  const [hasLoadedStorage, setHasLoadedStorage] = useState(false);
  const [currentUrl, setCurrentUrl] = useState<string>('/');
  const manualPopIndexRef = useRef<number | null>(null);

  useEffect(() => {
    const stored = readStoredHistory();
    if (stored.length > 0) {
      setHistoryStack((prev) => {
        if (prev.length === 0) return stored;
        // Merge stored history before any route recorded during initial mount
        const current = prev[prev.length - 1];
        const currentPath = getPathnameFromUrl(current);
        let foundIdx = -1;
        for (let i = stored.length - 1; i >= 0; i -= 1) {
          if (getPathnameFromUrl(stored[i]) === currentPath) {
            foundIdx = i;
            break;
          }
        }
        const merged =
          foundIdx !== -1
            ? [...stored.slice(0, foundIdx), current]
            : [...stored, current].slice(-MAX_HISTORY);
        writeStoredHistory(merged);
        return merged;
      });
    }
    setHasLoadedStorage(true);
  }, []);

  const handleRouteChange = useCallback((nextUrl: string) => {
    setCurrentUrl(nextUrl);
    setHistoryStack((prev) => {
      const nextPath = getPathnameFromUrl(nextUrl);

      // If triggered by our own SmartBackLink click, truncate cleanly to target index
      if (manualPopIndexRef.current !== null) {
        const idx = manualPopIndexRef.current;
        manualPopIndexRef.current = null;
        if (idx >= 0 && idx < prev.length) {
          const sliced = prev.slice(0, idx + 1);
          sliced[idx] = nextUrl;
          writeStoredHistory(sliced);
          return sliced;
        }
      }

      if (prev.length === 0) {
        const initial = [nextUrl];
        if (hasLoadedStorage) {
          writeStoredHistory(initial);
        }
        return initial;
      }

      const topUrl = prev[prev.length - 1];
      if (topUrl === nextUrl) {
        return prev;
      }

      const topPath = getPathnameFromUrl(topUrl);

      // Query/hash update on the same pathname replaces top entry rather than polluting history
      if (topPath === nextPath) {
        const replaced = [...prev.slice(0, -1), nextUrl];
        writeStoredHistory(replaced);
        return replaced;
      }

      // If navigating back to an earlier page in the stack (e.g. browser back or nav jump),
      // truncate back to that entry so in-built back buttons never ping-pong.
      let existingIdx = -1;
      for (let i = prev.length - 1; i >= 0; i -= 1) {
        if (getPathnameFromUrl(prev[i]) === nextPath) {
          existingIdx = i;
          break;
        }
      }
      if (existingIdx !== -1) {
        const truncated = [...prev.slice(0, existingIdx), nextUrl];
        writeStoredHistory(truncated);
        return truncated;
      }

      const next = [...prev, nextUrl].slice(-MAX_HISTORY);
      writeStoredHistory(next);
      return next;
    });
  }, [hasLoadedStorage]);

  const popToIndex = useCallback((index: number) => {
    if (index < 0) return;
    manualPopIndexRef.current = index;
    setHistoryStack((prev) => {
      if (index >= prev.length) return prev;
      const truncated = prev.slice(0, index + 1);
      writeStoredHistory(truncated);
      return truncated;
    });
  }, []);

  const getBackTarget = useCallback(
    ({ fallbackHref, fallbackLabel, skipPrefixes }: BackTargetOptions): BackTarget => {
      const currentPath = getPathnameFromUrl(currentUrl);

      for (let i = historyStack.length - 2; i >= 0; i -= 1) {
        const candidate = historyStack[i];
        const candidatePath = getPathnameFromUrl(candidate);

        if (candidatePath === currentPath) continue;
        if (
          skipPrefixes?.some(
            (prefix) => candidatePath === prefix || candidatePath.startsWith(`${prefix}/`),
          )
        ) {
          continue;
        }
        // Never send an authenticated user back to /login
        if (role && candidatePath === '/login') continue;
        // Enforce role boundaries on back candidates
        if (candidatePath.startsWith('/manager') && role !== 'admin') continue;
        if (candidatePath.startsWith('/admin') && role !== 'admin') continue;
        if (candidatePath.startsWith('/tutor') && role !== 'tutor') continue;
        if (candidatePath === '/dashboard' && role !== 'learner') continue;

        return {
          href: candidate,
          label: getRouteBackLabel(candidate),
          historyIndex: i,
        };
      }

      return {
        href: fallbackHref,
        label: fallbackLabel,
        historyIndex: -1,
      };
    },
    [currentUrl, historyStack, role],
  );

  const value = useMemo<NavigationHistoryContextValue>(
    () => ({
      historyStack,
      currentUrl,
      getBackTarget,
      popToIndex,
    }),
    [historyStack, currentUrl, getBackTarget, popToIndex],
  );

  return (
    <NavigationHistoryContext.Provider value={value}>
      <Suspense fallback={null}>
        <RouteTracker onRouteChange={handleRouteChange} />
      </Suspense>
      {children}
    </NavigationHistoryContext.Provider>
  );
}

export function useNavigationHistory() {
  return useContext(NavigationHistoryContext);
}
