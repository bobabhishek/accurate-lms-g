'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useAuth, type Role } from './auth-context';
import {
  computeRatingSummary,
  defaultPolicySettings,
  getCourse,
  students,
  type CourseRatingSummary,
  type StarDistribution,
  type VideoLanguage,
} from './data';
import { getGateExamAfterChapter, getGateExamById } from './unit1-quizzes';

export type ChapterWatchProgress = {
  maxWatchedTime: number;
  duration: number;
  watchPct: number;
  videoCompleted: boolean;
  explicitlyUnmarked?: boolean;
  updatedAt: string;
};

export type GateAttemptRecord = {
  attemptsCount: number;
  attemptSeed: number;
  firstAttemptScore: number | null;
  bestScore: number;
  lastScore: number | null;
  passed: boolean;
  passedOnFirstTry: boolean;
  pointsAwarded: number;
};

export type LessonRatingValue = 1 | 2 | 3 | 4 | 5;

export type LessonRatingRecord = {
  stars: LessonRatingValue;
  comment?: string;
  submittedAt: string;
  updatedAt: string;
};

export type CourseProgressRecord = {
  chapters: Record<number, ChapterWatchProgress>;
};

type PersistedLearnerProgress = {
  preferredLanguage: VideoLanguage;
  courses: Record<string, CourseProgressRecord>;
  optionalQuizPoints: Record<number, number>;
  gateAttempts: Record<string, GateAttemptRecord>;
  lessonRatings: Record<string, Record<number, LessonRatingRecord>>;
};

type LearnerProgressContextValue = {
  isHydrated: boolean;
  passPercentage: number;
  preferredLanguage: VideoLanguage;
  setPreferredLanguage: (lang: VideoLanguage) => void;
  getChapterProgress: (courseId: string, chapterNo: number) => ChapterWatchProgress;
  recordVideoProgress: (
    courseId: string,
    chapterNo: number,
    currentTime: number,
    duration: number,
    forceComplete?: boolean,
  ) => void;
  setChapterCompleted: (courseId: string, chapterNo: number, completed: boolean) => void;
  isChapterCompleted: (courseId: string, chapterNo: number) => boolean;
  isChapterUnlocked: (courseId: string, chapterNo: number, role?: Role) => boolean;
  getCompletedChapterCount: (courseId: string) => number;
  recordOptionalQuizResult: (chapterNo: number, passed: boolean, allChecked: boolean) => void;
  getGateAttempt: (gateId: string) => GateAttemptRecord;
  recordGateAttempt: (gateId: string, scorePct: number, thresholdPct: number) => void;
  retryGateAttempt: (gateId: string) => void;
  isGatePassed: (courseId: string, gateId: string) => boolean;
  submitLessonRating: (
    courseId: string,
    chapterNo: number,
    stars: LessonRatingValue,
    comment?: string,
  ) => void;
  getLessonRating: (courseId: string, chapterNo: number) => LessonRatingRecord | null;
  aggregateCourseRatings: (courseId: string) => CourseRatingSummary;
  totalLeaderboardPoints: number;
};

const STORAGE_PREFIX = 'acqe_learner_progress_v1_';
const MANAGER_STATE_KEY = 'acqe_manager_state_v2';

const DEFAULT_CHAPTER_PROGRESS: ChapterWatchProgress = {
  maxWatchedTime: 0,
  duration: 0,
  watchPct: 0,
  videoCompleted: false,
  updatedAt: '',
};

const DEFAULT_GATE_ATTEMPT: GateAttemptRecord = {
  attemptsCount: 0,
  attemptSeed: 0,
  firstAttemptScore: null,
  bestScore: 0,
  lastScore: null,
  passed: false,
  passedOnFirstTry: false,
  pointsAwarded: 0,
};

const EMPTY_STATE: PersistedLearnerProgress = {
  preferredLanguage: 'en',
  courses: {},
  optionalQuizPoints: {},
  gateAttempts: {},
  lessonRatings: {},
};

const LearnerProgressContext = createContext<LearnerProgressContextValue>({
  isHydrated: false,
  passPercentage: defaultPolicySettings.passPercentage,
  preferredLanguage: 'en',
  setPreferredLanguage: () => {},
  getChapterProgress: () => DEFAULT_CHAPTER_PROGRESS,
  recordVideoProgress: () => {},
  setChapterCompleted: () => {},
  isChapterCompleted: () => false,
  isChapterUnlocked: (_courseId, chapterNo) => chapterNo <= 1,
  getCompletedChapterCount: () => 0,
  recordOptionalQuizResult: () => {},
  getGateAttempt: () => DEFAULT_GATE_ATTEMPT,
  recordGateAttempt: () => {},
  retryGateAttempt: () => {},
  isGatePassed: () => false,
  submitLessonRating: () => {},
  getLessonRating: () => null,
  aggregateCourseRatings: (courseId: string) =>
    getCourse(courseId)?.ratingSummary ?? computeRatingSummary({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }),
  totalLeaderboardPoints: 0,
});

export function aggregateCourseRatingsFromStorage(courseId: string): CourseRatingSummary {
  const base = getCourse(courseId)?.ratingSummary?.starDistribution;
  const dist: StarDistribution = {
    5: base?.[5] ?? 0,
    4: base?.[4] ?? 0,
    3: base?.[3] ?? 0,
    2: base?.[2] ?? 0,
    1: base?.[1] ?? 0,
  };

  if (typeof window !== 'undefined') {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (!key || !key.startsWith(STORAGE_PREFIX)) continue;
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Partial<PersistedLearnerProgress>;
        const courseRatings = parsed?.lessonRatings?.[courseId];
        if (!courseRatings || typeof courseRatings !== 'object') continue;
        for (const rec of Object.values(courseRatings)) {
          if (rec && rec.stars >= 1 && rec.stars <= 5) {
            dist[rec.stars as LessonRatingValue] += 1;
          }
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }

  return computeRatingSummary(dist);
}

function readConfiguredPassPercentage(): number {
  if (typeof window === 'undefined') return defaultPolicySettings.passPercentage;
  try {
    const raw = window.localStorage.getItem(MANAGER_STATE_KEY);
    if (!raw) return defaultPolicySettings.passPercentage;
    const parsed = JSON.parse(raw) as { policies?: { passPercentage?: number } };
    const pct = parsed?.policies?.passPercentage;
    if (typeof pct === 'number' && pct >= 50 && pct <= 100) {
      return pct;
    }
  } catch {
    // Ignore malformed manager state
  }
  return defaultPolicySettings.passPercentage;
}

export function LearnerProgressProvider({ children }: { children: React.ReactNode }) {
  const { user, isHydrated: authHydrated } = useAuth();
  const [state, setState] = useState<PersistedLearnerProgress>(EMPTY_STATE);
  const [passPercentage, setPassPercentage] = useState<number>(
    defaultPolicySettings.passPercentage,
  );
  const [isHydrated, setIsHydrated] = useState(false);

  const storageKey = user?.id ? `${STORAGE_PREFIX}${user.id}` : `${STORAGE_PREFIX}guest`;

  useEffect(() => {
    const syncPolicy = () => {
      setPassPercentage(readConfiguredPassPercentage());
    };
    syncPolicy();
    window.addEventListener('storage', syncPolicy);
    window.addEventListener('focus', syncPolicy);
    window.addEventListener('acqe-policy-updated', syncPolicy);
    return () => {
      window.removeEventListener('storage', syncPolicy);
      window.removeEventListener('focus', syncPolicy);
      window.removeEventListener('acqe-policy-updated', syncPolicy);
    };
  }, []);

  useEffect(() => {
    if (!authHydrated) return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedLearnerProgress>;
        setState({
          preferredLanguage:
            parsed.preferredLanguage === 'kn' || parsed.preferredLanguage === 'mr'
              ? parsed.preferredLanguage
              : 'en',
          courses: parsed.courses && typeof parsed.courses === 'object' ? parsed.courses : {},
          optionalQuizPoints:
            parsed.optionalQuizPoints && typeof parsed.optionalQuizPoints === 'object'
              ? parsed.optionalQuizPoints
              : {},
          gateAttempts:
            parsed.gateAttempts && typeof parsed.gateAttempts === 'object'
              ? parsed.gateAttempts
              : {},
          lessonRatings:
            parsed.lessonRatings && typeof parsed.lessonRatings === 'object'
              ? parsed.lessonRatings
              : {},
        });
      } else {
        setState(EMPTY_STATE);
      }
    } catch {
      setState(EMPTY_STATE);
    } finally {
      setIsHydrated(true);
    }
  }, [authHydrated, storageKey]);

  const persist = useCallback(
    (updater: (prev: PersistedLearnerProgress) => PersistedLearnerProgress) => {
      setState((prev) => {
        const next = updater(prev);
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignore storage write errors in restricted browsing contexts.
        }
        return next;
      });
    },
    [storageKey],
  );

  const setPreferredLanguage = useCallback(
    (lang: VideoLanguage) => {
      persist((prev) => ({ ...prev, preferredLanguage: lang }));
    },
    [persist],
  );

  const studentRecord = useMemo(
    () => (user?.studentId ? students.find((s) => s.id === user.studentId) : undefined),
    [user?.studentId],
  );

  const getChapterProgress = useCallback(
    (courseId: string, chapterNo: number): ChapterWatchProgress => {
      return state.courses[courseId]?.chapters?.[chapterNo] ?? DEFAULT_CHAPTER_PROGRESS;
    },
    [state.courses],
  );

  const recordVideoProgress = useCallback(
    (
      courseId: string,
      chapterNo: number,
      currentTime: number,
      duration: number,
      forceComplete = false,
    ) => {
      if (!isFinite(currentTime) || currentTime < 0) return;
      const safeDuration = isFinite(duration) && duration > 0 ? duration : 0;

      persist((prev) => {
        const prevCourse = prev.courses[courseId] ?? { chapters: {} };
        const prevChapter = prevCourse.chapters[chapterNo] ?? DEFAULT_CHAPTER_PROGRESS;
        const nextMaxWatched = Math.max(prevChapter.maxWatchedTime, currentTime);
        const effectiveDuration = Math.max(prevChapter.duration, safeDuration);
        const computedPct =
          effectiveDuration > 0
            ? Math.min(100, Math.round((nextMaxWatched / effectiveDuration) * 100))
            : prevChapter.watchPct;
        const completed =
          prevChapter.videoCompleted ||
          forceComplete ||
          (effectiveDuration > 0 && nextMaxWatched >= effectiveDuration - 0.5);

        if (
          Math.abs(nextMaxWatched - prevChapter.maxWatchedTime) < 0.75 &&
          effectiveDuration === prevChapter.duration &&
          completed === prevChapter.videoCompleted
        ) {
          return prev;
        }

        return {
          ...prev,
          courses: {
            ...prev.courses,
            [courseId]: {
              ...prevCourse,
              chapters: {
                ...prevCourse.chapters,
                [chapterNo]: {
                  maxWatchedTime: nextMaxWatched,
                  duration: effectiveDuration,
                  watchPct: completed ? 100 : computedPct,
                  videoCompleted: completed,
                  updatedAt: new Date().toISOString(),
                },
              },
            },
          },
        };
      });
    },
    [persist],
  );

  const setChapterCompleted = useCallback(
    (courseId: string, chapterNo: number, completed: boolean) => {
      const isManager = user?.role === 'manager';
      const seededCompleted = Boolean(
        studentRecord?.completedLessons?.[courseId]?.includes(chapterNo),
      );

      persist((prev) => {
        const prevCourse = prev.courses[courseId] ?? { chapters: {} };
        const prevChapter = prevCourse.chapters[chapterNo] ?? DEFAULT_CHAPTER_PROGRESS;
        const trulyWatched100 =
          prevChapter.videoCompleted ||
          prevChapter.watchPct >= 100 ||
          (prevChapter.duration > 0 && prevChapter.maxWatchedTime >= prevChapter.duration - 0.5) ||
          seededCompleted;

        if (completed && !isManager && !trulyWatched100) {
          return prev;
        }

        const effectiveDuration = prevChapter.duration || 1;
        const nextMaxWatched = completed
          ? Math.max(prevChapter.maxWatchedTime, effectiveDuration)
          : prevChapter.maxWatchedTime;
        const nextPct = completed ? 100 : prevChapter.watchPct;

        return {
          ...prev,
          courses: {
            ...prev.courses,
            [courseId]: {
              ...prevCourse,
              chapters: {
                ...prevCourse.chapters,
                [chapterNo]: {
                  maxWatchedTime: nextMaxWatched,
                  duration: prevChapter.duration,
                  watchPct: nextPct,
                  videoCompleted: completed,
                  explicitlyUnmarked: !completed,
                  updatedAt: new Date().toISOString(),
                },
              },
            },
          },
        };
      });
    },
    [persist, studentRecord, user?.role],
  );

  const recordOptionalQuizResult = useCallback(
    (chapterNo: number, passed: boolean, allChecked: boolean) => {
      if (!allChecked) return;
      const earned = passed ? 15 : 10;
      persist((prev) => {
        const prevPts = prev.optionalQuizPoints[chapterNo] ?? 0;
        if (prevPts >= earned) return prev;
        return {
          ...prev,
          optionalQuizPoints: {
            ...prev.optionalQuizPoints,
            [chapterNo]: earned,
          },
        };
      });
    },
    [persist],
  );

  const getGateAttempt = useCallback(
    (gateId: string): GateAttemptRecord => {
      return state.gateAttempts[gateId] ?? DEFAULT_GATE_ATTEMPT;
    },
    [state.gateAttempts],
  );

  const recordGateAttempt = useCallback(
    (gateId: string, scorePct: number, thresholdPct: number) => {
      persist((prev) => {
        const cur = prev.gateAttempts[gateId] ?? DEFAULT_GATE_ATTEMPT;
        const nextAttempts = cur.attemptsCount + 1;
        const isFirst = cur.firstAttemptScore === null;
        const didPass = scorePct >= thresholdPct;
        const nextPassedOnFirst = isFirst ? didPass : cur.passedOnFirstTry;
        const nextPoints = didPass
          ? Math.max(cur.pointsAwarded, nextPassedOnFirst ? 75 : 50)
          : cur.pointsAwarded;

        return {
          ...prev,
          gateAttempts: {
            ...prev.gateAttempts,
            [gateId]: {
              attemptsCount: nextAttempts,
              attemptSeed: cur.attemptSeed,
              firstAttemptScore: isFirst ? scorePct : cur.firstAttemptScore,
              bestScore: Math.max(cur.bestScore, scorePct),
              lastScore: scorePct,
              passed: cur.passed || didPass,
              passedOnFirstTry: nextPassedOnFirst,
              pointsAwarded: nextPoints,
            },
          },
        };
      });
    },
    [persist],
  );

  const retryGateAttempt = useCallback(
    (gateId: string) => {
      persist((prev) => {
        const cur = prev.gateAttempts[gateId] ?? DEFAULT_GATE_ATTEMPT;
        return {
          ...prev,
          gateAttempts: {
            ...prev.gateAttempts,
            [gateId]: {
              ...cur,
              attemptSeed: cur.attemptSeed + 1,
            },
          },
        };
      });
    },
    [persist],
  );

  const isChapterCompleted = useCallback(
    (courseId: string, chapterNo: number): boolean => {
      const stored = state.courses[courseId]?.chapters?.[chapterNo];
      if (stored?.videoCompleted) return true;
      if (stored?.explicitlyUnmarked) return false;
      return Boolean(studentRecord?.completedLessons?.[courseId]?.includes(chapterNo));
    },
    [state.courses, studentRecord],
  );

  const isGatePassed = useCallback(
    (courseId: string, gateId: string): boolean => {
      if (state.gateAttempts[gateId]?.passed) return true;
      const exam = getGateExamById(gateId);
      if (exam?.unlocksChapter !== null && exam?.unlocksChapter !== undefined) {
        return Boolean(studentRecord?.completedLessons?.[courseId]?.includes(exam.unlocksChapter));
      }
      return false;
    },
    [state.gateAttempts, studentRecord],
  );

  const isChapterUnlocked = useCallback(
    (courseId: string, chapterNo: number, roleOverride?: Role): boolean => {
      const effectiveRole = roleOverride ?? user?.role ?? null;
      if (effectiveRole === 'manager') return true;
      if (chapterNo <= 1) return true;
      if (!isChapterCompleted(courseId, chapterNo - 1)) return false;

      const blockingGate = getGateExamAfterChapter(chapterNo - 1);
      if (blockingGate && !isGatePassed(courseId, blockingGate.id)) {
        return false;
      }
      return true;
    },
    [user?.role, isChapterCompleted, isGatePassed],
  );

  const getCompletedChapterCount = useCallback(
    (courseId: string): number => {
      const completedSet = new Set<number>(studentRecord?.completedLessons?.[courseId] ?? []);
      const storedChapters = state.courses[courseId]?.chapters ?? {};
      for (const [chKey, chProg] of Object.entries(storedChapters)) {
        const num = Number(chKey);
        if (chProg.videoCompleted) {
          completedSet.add(num);
        } else if (chProg.explicitlyUnmarked) {
          completedSet.delete(num);
        }
      }
      return completedSet.size;
    },
    [state.courses, studentRecord],
  );

  const submitLessonRating = useCallback(
    (courseId: string, chapterNo: number, stars: LessonRatingValue, comment?: string) => {
      const now = new Date().toISOString();
      const trimmedComment = comment?.trim() ? comment.trim() : undefined;
      persist((prev) => {
        const courseRatings = prev.lessonRatings[courseId] ?? {};
        const existing = courseRatings[chapterNo];
        return {
          ...prev,
          lessonRatings: {
            ...prev.lessonRatings,
            [courseId]: {
              ...courseRatings,
              [chapterNo]: {
                stars,
                comment: trimmedComment,
                submittedAt: existing?.submittedAt ?? now,
                updatedAt: now,
              },
            },
          },
        };
      });
    },
    [persist],
  );

  const getLessonRating = useCallback(
    (courseId: string, chapterNo: number): LessonRatingRecord | null => {
      return state.lessonRatings[courseId]?.[chapterNo] ?? null;
    },
    [state.lessonRatings],
  );

  const aggregateCourseRatings = useCallback(
    (courseId: string): CourseRatingSummary => {
      // Dependency on state.lessonRatings ensures fresh recomputation on submit
      void state.lessonRatings[courseId];
      return aggregateCourseRatingsFromStorage(courseId);
    },
    [state.lessonRatings],
  );

  const totalLeaderboardPoints = useMemo(() => {
    const optPts = Object.values(state.optionalQuizPoints).reduce((sum, p) => sum + p, 0);
    const gatePts = Object.values(state.gateAttempts).reduce((sum, g) => sum + g.pointsAwarded, 0);
    const ratingPts = Object.values(state.lessonRatings).reduce(
      (sum, chapters) => sum + Object.keys(chapters).length * 5,
      0,
    );
    return optPts + gatePts + ratingPts;
  }, [state.optionalQuizPoints, state.gateAttempts, state.lessonRatings]);

  const value = useMemo<LearnerProgressContextValue>(
    () => ({
      isHydrated,
      passPercentage,
      preferredLanguage: state.preferredLanguage,
      setPreferredLanguage,
      getChapterProgress,
      recordVideoProgress,
      setChapterCompleted,
      isChapterCompleted,
      isChapterUnlocked,
      getCompletedChapterCount,
      recordOptionalQuizResult,
      getGateAttempt,
      recordGateAttempt,
      retryGateAttempt,
      isGatePassed,
      submitLessonRating,
      getLessonRating,
      aggregateCourseRatings,
      totalLeaderboardPoints,
    }),
    [
      isHydrated,
      passPercentage,
      state.preferredLanguage,
      setPreferredLanguage,
      getChapterProgress,
      recordVideoProgress,
      setChapterCompleted,
      isChapterCompleted,
      isChapterUnlocked,
      getCompletedChapterCount,
      recordOptionalQuizResult,
      getGateAttempt,
      recordGateAttempt,
      retryGateAttempt,
      isGatePassed,
      submitLessonRating,
      getLessonRating,
      aggregateCourseRatings,
      totalLeaderboardPoints,
    ],
  );

  return (
    <LearnerProgressContext.Provider value={value}>
      {children}
    </LearnerProgressContext.Provider>
  );
}

export function useLearnerProgress() {
  return useContext(LearnerProgressContext);
}
