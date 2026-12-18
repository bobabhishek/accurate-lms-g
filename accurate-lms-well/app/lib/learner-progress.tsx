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
import { useAuth, type Role } from './auth-context';
import {
  computeRatingSummary,
  defaultPolicySettings,
  getCourse,
  type CourseRatingSummary,
  type VideoLanguage,
} from './data';
import { useLmsStore } from './lms-store';
import type {
  ChapterWatchProgress,
  GateAttemptRecord,
  LessonRatingRecord,
  LessonRatingValue,
  ServerLearnerProgressRecord,
} from './lms-types';
import { getGateExamAfterChapter, getGateExamById } from './unit1-quizzes-data';

export type {
  ChapterWatchProgress,
  GateAttemptRecord,
  LessonRatingRecord,
  LessonRatingValue,
};

type LearnerProgressContextValue = {
  isHydrated: boolean;
  passPercentage: number;
  maxQuizAttempts: number;
  sequentialUnlock: boolean;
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
  submitGateExam: (
    gateId: string,
    selected: Record<string, number>,
  ) => Promise<{ ok: boolean; error?: string }>;
  retryGateAttempt: (gateId: string) => Promise<{ ok: boolean; error?: string }>;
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

const LearnerProgressContext = createContext<LearnerProgressContextValue>({
  isHydrated: false,
  passPercentage: defaultPolicySettings.passPercentage,
  maxQuizAttempts: defaultPolicySettings.maxQuizAttempts,
  sequentialUnlock: defaultPolicySettings.sequentialUnlock,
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
  submitGateExam: async () => ({ ok: false }),
  retryGateAttempt: async () => ({ ok: false }),
  isGatePassed: () => false,
  submitLessonRating: () => {},
  getLessonRating: () => null,
  aggregateCourseRatings: (courseId: string) =>
    getCourse(courseId)?.ratingSummary ?? computeRatingSummary({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }),
  totalLeaderboardPoints: 0,
});

export function LearnerProgressProvider({ children }: { children: React.ReactNode }) {
  const { user, isHydrated: authHydrated } = useAuth();
  const {
    isHydrated: storeHydrated,
    students,
    policies,
    learnerProgress,
    courseRatings,
    postProgress,
  } = useLmsStore();

  const [optimistic, setOptimistic] = useState<ServerLearnerProgressRecord>(learnerProgress);
  const lastVideoSyncRef = useRef<Record<string, number>>({});

  useEffect(() => {
    setOptimistic(learnerProgress);
  }, [learnerProgress]);

  const studentRecord = useMemo(() => {
    if (!user) return undefined;
    return students.find(
      (s) =>
        s.id === user.studentId ||
        s.id === user.id ||
        s.email.toLowerCase() === user.email.toLowerCase(),
    );
  }, [students, user]);

  const setPreferredLanguage = useCallback(
    (lang: VideoLanguage) => {
      setOptimistic((prev) => ({ ...prev, preferredLanguage: lang }));
      if (user) {
        void postProgress({ action: 'set_language', language: lang });
      }
    },
    [postProgress, user],
  );

  const getChapterProgress = useCallback(
    (courseId: string, chapterNo: number): ChapterWatchProgress => {
      return optimistic.courses[courseId]?.chapters?.[chapterNo] ?? DEFAULT_CHAPTER_PROGRESS;
    },
    [optimistic.courses],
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

      let shouldSyncServer = forceComplete;
      setOptimistic((prev) => {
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

        const key = `${courseId}:${chapterNo}`;
        const nowMs = Date.now();
        if (completed && !prevChapter.videoCompleted) {
          shouldSyncServer = true;
        } else if (nowMs - (lastVideoSyncRef.current[key] ?? 0) >= 8000) {
          shouldSyncServer = true;
        }
        if (shouldSyncServer) {
          lastVideoSyncRef.current[key] = nowMs;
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

      if (user && shouldSyncServer) {
        void postProgress({
          action: 'video_progress',
          courseId,
          chapterNo,
          currentTime,
          duration: safeDuration,
          forceComplete,
        });
      }
    },
    [postProgress, user],
  );

  const setChapterCompleted = useCallback(
    (courseId: string, chapterNo: number, completed: boolean) => {
      const isManager = user?.role === 'admin' || user?.role === 'tutor';
      const seededCompleted = Boolean(studentRecord?.completedLessons?.[courseId]?.includes(chapterNo));

      setOptimistic((prev) => {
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
        return {
          ...prev,
          courses: {
            ...prev.courses,
            [courseId]: {
              ...prevCourse,
              chapters: {
                ...prevCourse.chapters,
                [chapterNo]: {
                  maxWatchedTime: completed
                    ? Math.max(prevChapter.maxWatchedTime, effectiveDuration)
                    : prevChapter.maxWatchedTime,
                  duration: prevChapter.duration,
                  watchPct: completed ? 100 : prevChapter.watchPct,
                  videoCompleted: completed,
                  explicitlyUnmarked: !completed,
                  updatedAt: new Date().toISOString(),
                },
              },
            },
          },
        };
      });

      if (user) {
        void postProgress({
          action: 'chapter_complete',
          courseId,
          chapterNo,
          completed,
        });
      }
    },
    [postProgress, studentRecord, user],
  );

  const recordOptionalQuizResult = useCallback(
    (chapterNo: number, passed: boolean, allChecked: boolean) => {
      if (!allChecked) return;
      const earned = passed ? 15 : 10;
      setOptimistic((prev) => {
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
    [],
  );

  const getGateAttempt = useCallback(
    (gateId: string): GateAttemptRecord => {
      return optimistic.gateAttempts[gateId] ?? DEFAULT_GATE_ATTEMPT;
    },
    [optimistic.gateAttempts],
  );

  const submitGateExam = useCallback(
    async (gateId: string, selected: Record<string, number>) => {
      if (!user) return { ok: false, error: 'Authentication required.' };
      return postProgress({ action: 'gate_attempt', gateId, selected });
    },
    [postProgress, user],
  );

  const recordGateAttempt = useCallback(
    (gateId: string, scorePct: number, thresholdPct: number) => {
      setOptimistic((prev) => {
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
    [],
  );

  const retryGateAttempt = useCallback(
    async (gateId: string) => {
      if (!user) return { ok: false, error: 'Authentication required.' };
      return postProgress({ action: 'gate_retry', gateId });
    },
    [postProgress, user],
  );

  const isChapterCompleted = useCallback(
    (courseId: string, chapterNo: number): boolean => {
      const stored = optimistic.courses[courseId]?.chapters?.[chapterNo];
      if (stored?.videoCompleted) return true;
      if (stored?.explicitlyUnmarked) return false;
      return Boolean(studentRecord?.completedLessons?.[courseId]?.includes(chapterNo));
    },
    [optimistic.courses, studentRecord],
  );

  const isGatePassed = useCallback(
    (courseId: string, gateId: string): boolean => {
      if (optimistic.gateAttempts[gateId]?.passed) return true;
      const exam = getGateExamById(gateId);
      if (exam?.unlocksChapter !== null && exam?.unlocksChapter !== undefined) {
        return Boolean(studentRecord?.completedLessons?.[courseId]?.includes(exam.unlocksChapter));
      }
      return false;
    },
    [optimistic.gateAttempts, studentRecord],
  );

  const isChapterUnlocked = useCallback(
    (courseId: string, chapterNo: number, roleOverride?: Role): boolean => {
      const effectiveRole = roleOverride ?? user?.role ?? null;
      if (effectiveRole === 'admin' || effectiveRole === 'tutor') return true;
      if (!policies.sequentialUnlock) return true;
      if (chapterNo <= 1) return true;
      if (!isChapterCompleted(courseId, chapterNo - 1)) return false;

      const blockingGate = getGateExamAfterChapter(chapterNo - 1);
      if (blockingGate && !isGatePassed(courseId, blockingGate.id)) {
        return false;
      }
      return true;
    },
    [user?.role, policies.sequentialUnlock, isChapterCompleted, isGatePassed],
  );

  const getCompletedChapterCount = useCallback(
    (courseId: string): number => {
      const completedSet = new Set<number>(studentRecord?.completedLessons?.[courseId] ?? []);
      const storedChapters = optimistic.courses[courseId]?.chapters ?? {};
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
    [optimistic.courses, studentRecord],
  );

  const submitLessonRating = useCallback(
    (courseId: string, chapterNo: number, stars: LessonRatingValue, comment?: string) => {
      const now = new Date().toISOString();
      const trimmedComment = comment?.trim() ? comment.trim() : undefined;
      setOptimistic((prev) => {
        const prevCourseRatings = prev.lessonRatings[courseId] ?? {};
        const existing = prevCourseRatings[chapterNo];
        return {
          ...prev,
          lessonRatings: {
            ...prev.lessonRatings,
            [courseId]: {
              ...prevCourseRatings,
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
      if (user) {
        void postProgress({
          action: 'lesson_rating',
          courseId,
          chapterNo,
          stars,
          comment: trimmedComment,
        });
      }
    },
    [postProgress, user],
  );

  const getLessonRating = useCallback(
    (courseId: string, chapterNo: number): LessonRatingRecord | null => {
      return optimistic.lessonRatings[courseId]?.[chapterNo] ?? null;
    },
    [optimistic.lessonRatings],
  );

  const aggregateCourseRatings = useCallback(
    (courseId: string): CourseRatingSummary => {
      return (
        courseRatings[courseId] ??
        getCourse(courseId)?.ratingSummary ??
        computeRatingSummary({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 })
      );
    },
    [courseRatings],
  );

  const totalLeaderboardPoints = useMemo(() => {
    const optPts = Object.values(optimistic.optionalQuizPoints).reduce((sum, p) => sum + p, 0);
    const gatePts = Object.values(optimistic.gateAttempts).reduce(
      (sum, g) => sum + g.pointsAwarded,
      0,
    );
    const ratingPts = Object.values(optimistic.lessonRatings).reduce(
      (sum, chapters) => sum + Object.keys(chapters).length * 5,
      0,
    );
    return optPts + gatePts + ratingPts;
  }, [optimistic.optionalQuizPoints, optimistic.gateAttempts, optimistic.lessonRatings]);

  const value = useMemo<LearnerProgressContextValue>(
    () => ({
      isHydrated: authHydrated && storeHydrated,
      passPercentage: policies.passPercentage,
      maxQuizAttempts: policies.maxQuizAttempts,
      sequentialUnlock: policies.sequentialUnlock,
      preferredLanguage: optimistic.preferredLanguage,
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
      submitGateExam,
      retryGateAttempt,
      isGatePassed,
      submitLessonRating,
      getLessonRating,
      aggregateCourseRatings,
      totalLeaderboardPoints,
    }),
    [
      authHydrated,
      storeHydrated,
      policies.passPercentage,
      policies.maxQuizAttempts,
      policies.sequentialUnlock,
      optimistic.preferredLanguage,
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
      submitGateExam,
      retryGateAttempt,
      isGatePassed,
      submitLessonRating,
      getLessonRating,
      aggregateCourseRatings,
      totalLeaderboardPoints,
    ],
  );

  return (
    <LearnerProgressContext.Provider value={value}>{children}</LearnerProgressContext.Provider>
  );
}

export function useLearnerProgress() {
  return useContext(LearnerProgressContext);
}
