'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './auth-context';
import {
  computeRatingSummary,
  courses,
  defaultPolicySettings,
  type AdminPolicySettings,
  type AuditLogEntry,
  type CourseRatingSummary,
  type Student,
} from './data';
import type {
  ScopedLmsStateResponse,
  ServerLearnerProgressRecord,
  TutorProfile,
  TutorStudentNote,
} from './lms-types';

const EMPTY_LEARNER_PROGRESS: ServerLearnerProgressRecord = {
  preferredLanguage: 'en',
  courses: {},
  optionalQuizPoints: {},
  chapterQuizProgress: {},
  gateAttempts: {},
  lessonRatings: {},
};

const DEFAULT_COURSE_RATINGS: Record<string, CourseRatingSummary> = Object.fromEntries(
  courses.map((c) => [
    c.id,
    c.ratingSummary ?? computeRatingSummary({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }),
  ]),
);

type LmsStoreContextValue = {
  isHydrated: boolean;
  syncError: string | null;
  students: Student[];
  tutors: TutorProfile[];
  policies: AdminPolicySettings;
  tutorNotes: TutorStudentNote[];
  auditLogs: AuditLogEntry[];
  learnerProgress: ServerLearnerProgressRecord;
  courseRatings: Record<string, CourseRatingSummary>;
  chapterRatings: Record<string, Record<number, CourseRatingSummary>>;
  refreshState: () => Promise<void>;
  applyServerState: (next: ScopedLmsStateResponse) => void;
  postProgress: (body: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  postTutorNote: (body: {
    studentId: string;
    courseId: string;
    note: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  postAdminAction: (body: Record<string, unknown>) => Promise<{
    ok: boolean;
    error?: string;
    routingSync?: ScopedLmsStateResponse['routingSync'];
  }>;
};

const LmsStoreContext = createContext<LmsStoreContextValue>({
  isHydrated: false,
  syncError: null,
  students: [],
  tutors: [],
  policies: defaultPolicySettings,
  tutorNotes: [],
  auditLogs: [],
  learnerProgress: EMPTY_LEARNER_PROGRESS,
  courseRatings: DEFAULT_COURSE_RATINGS,
  chapterRatings: {},
  refreshState: async () => {},
  applyServerState: () => {},
  postProgress: async () => ({ ok: false, error: 'LmsStoreProvider not initialized.' }),
  postTutorNote: async () => ({ ok: false, error: 'LmsStoreProvider not initialized.' }),
  postAdminAction: async () => ({ ok: false, error: 'LmsStoreProvider not initialized.' }),
});

export function LmsStoreProvider({ children }: { children: React.ReactNode }) {
  const { user, isHydrated: authHydrated, syncUser } = useAuth();
  const [serverState, setServerState] = useState<ScopedLmsStateResponse | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const applyServerState = useCallback(
    (next: ScopedLmsStateResponse) => {
      setServerState(next);
      setSyncError(null);
      if (next.user) {
        syncUser(next.user);
      }
    },
    [syncUser],
  );

  const refreshState = useCallback(async () => {
    if (!user || inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const res = await fetch('/api/lms/state', { cache: 'no-store' });
      if (res.status === 401) {
        setServerState(null);
        return;
      }
      if (!res.ok) {
        setSyncError('Unable to sync latest LMS data.');
        return;
      }
      const data = (await res.json()) as ScopedLmsStateResponse;
      applyServerState(data);
    } catch {
      setSyncError('Network error while syncing LMS data.');
    } finally {
      inFlightRef.current = false;
      setIsHydrated(true);
    }
  }, [user, applyServerState]);

  useEffect(() => {
    if (!authHydrated) return;
    if (!user) {
      setServerState(null);
      setSyncError(null);
      setIsHydrated(true);
      return;
    }

    setIsHydrated(false);
    void refreshState();

    const onFocus = () => {
      void refreshState();
    };
    window.addEventListener('focus', onFocus);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshState();
      }
    }, 5000);

    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [authHydrated, user?.id, refreshState]);

  const postProgress = useCallback(
    async (body: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/lms/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as ScopedLmsStateResponse & { error?: string };
        if (!res.ok) {
          return { ok: false, error: data.error || 'Failed to save progress.' };
        }
        applyServerState(data);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error saving progress.' };
      }
    },
    [applyServerState],
  );

  const postTutorNote = useCallback(
    async (body: {
      studentId: string;
      courseId: string;
      note: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/lms/tutor-notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as ScopedLmsStateResponse & { error?: string };
        if (!res.ok) {
          return { ok: false, error: data.error || 'Failed to save tutor note.' };
        }
        applyServerState(data);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error saving tutor note.' };
      }
    },
    [applyServerState],
  );

  const postAdminAction = useCallback(
    async (
      body: Record<string, unknown>,
    ): Promise<{
      ok: boolean;
      error?: string;
      routingSync?: ScopedLmsStateResponse['routingSync'];
    }> => {
      try {
        const res = await fetch('/api/lms/admin/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as ScopedLmsStateResponse & { error?: string };
        if (!res.ok) {
          return { ok: false, error: data.error || 'Failed to perform admin action.' };
        }
        applyServerState(data);
        return { ok: true, routingSync: data.routingSync };
      } catch {
        return { ok: false, error: 'Network error performing admin action.' };
      }
    },
    [applyServerState],
  );

  const value = useMemo<LmsStoreContextValue>(
    () => ({
      isHydrated,
      syncError,
      students: serverState?.students ?? [],
      tutors: serverState?.tutors ?? [],
      policies: serverState?.policies ?? defaultPolicySettings,
      tutorNotes: serverState?.tutorNotes ?? [],
      auditLogs: serverState?.auditLogs ?? [],
      learnerProgress: serverState?.learnerProgress ?? EMPTY_LEARNER_PROGRESS,
      courseRatings: serverState?.courseRatings ?? DEFAULT_COURSE_RATINGS,
      chapterRatings: serverState?.chapterRatings ?? {},
      refreshState,
      applyServerState,
      postProgress,
      postTutorNote,
      postAdminAction,
    }),
    [
      isHydrated,
      syncError,
      serverState,
      refreshState,
      applyServerState,
      postProgress,
      postTutorNote,
      postAdminAction,
    ],
  );

  return <LmsStoreContext.Provider value={value}>{children}</LmsStoreContext.Provider>;
}

export function useLmsStore() {
  return useContext(LmsStoreContext);
}
