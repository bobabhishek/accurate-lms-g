import { NextRequest, NextResponse } from 'next/server';
import { getCourse, type VideoLanguage } from '../../../lib/data';
import { getServerSessionUser } from '../../../lib/lms-auth';
import {
  buildScopedStateForUser,
  cleanText,
  createEmptyLearnerProgress,
  getCompletedChapterSet,
  isGateClearedForStudent,
  mutateLmsStore,
  syncStudentDerivedMetrics,
} from '../../../lib/lms-server';
import type { LessonRatingValue, ScopedLmsStateResponse } from '../../../lib/lms-types';
import {
  getChapterScoreSummary,
  getGateExamAfterChapter,
  getGateExamById,
  getGateQuestions,
  getGateScoreSummary,
  getUnit1Chapter,
} from '../../../lib/unit1-quizzes-data';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type ProgressActionBody =
  | { action: 'set_language'; language: VideoLanguage }
  | {
      action: 'video_progress';
      courseId: string;
      chapterNo: number;
      currentTime: number;
      duration: number;
      forceComplete?: boolean;
    }
  | {
      action: 'chapter_complete';
      courseId: string;
      chapterNo: number;
      completed: boolean;
    }
  | {
      action: 'chapter_quiz_action';
      chapterNo: number;
      op: 'select' | 'check' | 'check_all' | 'reset';
      questionNo?: number;
      optionIndex?: number;
    }
  | {
      action: 'gate_attempt';
      gateId: string;
      selected: Record<string, number>;
    }
  | {
      action: 'gate_retry';
      gateId: string;
    }
  | {
      action: 'lesson_rating';
      courseId: string;
      chapterNo: number;
      stars: number;
      comment?: string;
    };

export async function POST(req: NextRequest) {
  const user = await getServerSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let body: ProgressActionBody;
  try {
    body = (await req.json()) as ProgressActionBody;
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  type ProgressMutationResult =
    | { status: number; error: string }
    | { status: number; state: ScopedLmsStateResponse };

  const outcome = await mutateLmsStore<ProgressMutationResult>((store) => {
    const prevProgress =
      store.learnerProgressByUser[user.id] ?? createEmptyLearnerProgress();
    let nextProgress = { ...prevProgress };

    const studentIdx = store.students.findIndex(
      (s) =>
        s.id === user.studentId ||
        s.id === user.id ||
        s.email.toLowerCase() === user.email.toLowerCase(),
    );
    let nextStudent = studentIdx >= 0 ? { ...store.students[studentIdx] } : undefined;
    const isStaff = user.role === 'admin' || user.role === 'tutor';

    if (body.action === 'set_language') {
      const lang: VideoLanguage =
        body.language === 'kn' || body.language === 'mr' ? body.language : 'en';
      nextProgress = { ...nextProgress, preferredLanguage: lang };
    } else if (body.action === 'video_progress') {
      const courseId = cleanText(body.courseId, 60) || 'gdt-fundamentals';
      const chapterNo = Number(body.chapterNo);
      const currentTime = Number(body.currentTime);
      const duration = Number(body.duration);
      if (!Number.isFinite(chapterNo) || chapterNo < 1 || !Number.isFinite(currentTime) || currentTime < 0) {
        return { store, result: { status: 400, error: 'Invalid video progress parameters.' } };
      }

      if (nextStudent && !isStaff && !nextStudent.enrolledCourses.includes(courseId)) {
        return { store, result: { status: 403, error: 'You are not enrolled in this course.' } };
      }

      const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
      const prevCourse = nextProgress.courses[courseId] ?? { chapters: {} };
      const prevChap = prevCourse.chapters[chapterNo] ?? {
        maxWatchedTime: 0,
        duration: 0,
        watchPct: 0,
        videoCompleted: false,
        updatedAt: '',
      };

      const nextMaxWatched = Math.max(prevChap.maxWatchedTime, currentTime);
      const effectiveDuration = Math.max(prevChap.duration, safeDuration);
      const computedPct =
        effectiveDuration > 0
          ? Math.min(100, Math.round((nextMaxWatched / effectiveDuration) * 100))
          : prevChap.watchPct;
      const completed =
        prevChap.videoCompleted ||
        Boolean(body.forceComplete) ||
        (effectiveDuration > 0 && nextMaxWatched >= effectiveDuration - 0.5);

      const deltaSec = Math.max(0, nextMaxWatched - prevChap.maxWatchedTime);
      const addedMinutes = deltaSec >= 30 ? Math.round(deltaSec / 60) : 0;

      nextProgress = {
        ...nextProgress,
        courses: {
          ...nextProgress.courses,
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

      if (nextStudent) {
        const wasAlreadyDone = Boolean(nextStudent.completedLessons[courseId]?.includes(chapterNo));
        const course = getCourse(courseId);
        const lessonTitle =
          course?.lessons.find((l) => Number(l.no) === chapterNo)?.title ?? `Chapter ${chapterNo}`;

        nextStudent = {
          ...nextStudent,
          timeSpentMinutes: nextStudent.timeSpentMinutes + addedMinutes,
          lastActive: 'Just now',
          status: 'active',
          activity:
            completed && !wasAlreadyDone
              ? [
                  {
                    label: `Completed Unit 1 Chapter ${String(chapterNo).padStart(2, '0')}: ${lessonTitle}`,
                    time: 'Just now',
                    icon: 'lesson' as const,
                  },
                  ...nextStudent.activity,
                ].slice(0, 20)
              : nextStudent.activity,
        };
      }
    } else if (body.action === 'chapter_complete') {
      const courseId = cleanText(body.courseId, 60) || 'gdt-fundamentals';
      const chapterNo = Number(body.chapterNo);
      const completed = Boolean(body.completed);
      if (!Number.isFinite(chapterNo) || chapterNo < 1) {
        return { store, result: { status: 400, error: 'Invalid chapter number.' } };
      }

      if (nextStudent && !isStaff && !nextStudent.enrolledCourses.includes(courseId)) {
        return { store, result: { status: 403, error: 'You are not enrolled in this course.' } };
      }

      if (completed && !isStaff && store.policies.sequentialUnlock && chapterNo > 1) {
        const completedSet = getCompletedChapterSet(nextStudent, nextProgress, courseId);
        if (!completedSet.has(chapterNo - 1)) {
          return {
            store,
            result: {
              status: 403,
              error: `Sequential unlock policy requires completing Chapter ${chapterNo - 1} first.`,
            },
          };
        }
        const blockingGate = getGateExamAfterChapter(chapterNo - 1);
        if (blockingGate && !isGateClearedForStudent(nextStudent, nextProgress, courseId, blockingGate.id)) {
          return {
            store,
            result: {
              status: 403,
              error: `You must pass ${blockingGate.title} before unlocking Chapter ${chapterNo}.`,
            },
          };
        }
      }

      const prevCourse = nextProgress.courses[courseId] ?? { chapters: {} };
      const prevChap = prevCourse.chapters[chapterNo] ?? {
        maxWatchedTime: 0,
        duration: 0,
        watchPct: 0,
        videoCompleted: false,
        updatedAt: '',
      };
      const seededDone = Boolean(nextStudent?.completedLessons[courseId]?.includes(chapterNo));
      const trulyWatched =
        prevChap.videoCompleted ||
        prevChap.watchPct >= 100 ||
        (prevChap.duration > 0 && prevChap.maxWatchedTime >= prevChap.duration - 0.5) ||
        seededDone;

      if (completed && !isStaff && !trulyWatched) {
        return {
          store,
          result: { status: 400, error: 'Watch the full lesson video before marking complete.' },
        };
      }

      const effectiveDuration = prevChap.duration || 1;
      nextProgress = {
        ...nextProgress,
        courses: {
          ...nextProgress.courses,
          [courseId]: {
            ...prevCourse,
            chapters: {
              ...prevCourse.chapters,
              [chapterNo]: {
                maxWatchedTime: completed ? Math.max(prevChap.maxWatchedTime, effectiveDuration) : prevChap.maxWatchedTime,
                duration: prevChap.duration,
                watchPct: completed ? 100 : prevChap.watchPct,
                videoCompleted: completed,
                explicitlyUnmarked: !completed,
                updatedAt: new Date().toISOString(),
              },
            },
          },
        },
      };

      if (nextStudent) {
        const course = getCourse(courseId);
        const lessonTitle =
          course?.lessons.find((l) => Number(l.no) === chapterNo)?.title ?? `Chapter ${chapterNo}`;
        nextStudent = {
          ...nextStudent,
          lastActive: 'Just now',
          status: 'active',
          activity: completed
            ? [
                {
                  label: `Completed Unit 1 Chapter ${String(chapterNo).padStart(2, '0')}: ${lessonTitle}`,
                  time: 'Just now',
                  icon: 'lesson' as const,
                },
                ...nextStudent.activity,
              ].slice(0, 20)
            : nextStudent.activity,
        };
      }
    } else if (body.action === 'chapter_quiz_action') {
      const chapterNo = Number(body.chapterNo);
      const chapterData = getUnit1Chapter(chapterNo);
      const prevChapQuiz = nextProgress.chapterQuizProgress[chapterNo] ?? {
        selected: {},
        checked: {},
      };
      let nextChapQuiz = {
        selected: { ...prevChapQuiz.selected },
        checked: { ...prevChapQuiz.checked },
      };

      if (body.op === 'select' && typeof body.questionNo === 'number' && typeof body.optionIndex === 'number') {
        if (!nextChapQuiz.checked[body.questionNo]) {
          nextChapQuiz.selected[body.questionNo] = body.optionIndex;
        }
      } else if (body.op === 'check' && typeof body.questionNo === 'number') {
        if (typeof nextChapQuiz.selected[body.questionNo] === 'number') {
          nextChapQuiz.checked[body.questionNo] = true;
        }
      } else if (body.op === 'check_all') {
        for (const [qStr, opt] of Object.entries(nextChapQuiz.selected)) {
          if (typeof opt === 'number') {
            nextChapQuiz.checked[Number(qStr)] = true;
          }
        }
      } else if (body.op === 'reset') {
        nextChapQuiz = { selected: {}, checked: {} };
      }

      const nextChapterQuizProgress = {
        ...nextProgress.chapterQuizProgress,
        [chapterNo]: nextChapQuiz,
      };

      // Server-side grading when all questions in the chapter are checked
      const summary = getChapterScoreSummary(
        chapterData,
        nextChapQuiz,
        store.policies.passPercentage,
      );

      let nextOptPts = { ...nextProgress.optionalQuizPoints };
      if (summary.allChecked) {
        const earned = summary.passed ? 15 : 10;
        nextOptPts[chapterNo] = Math.max(nextOptPts[chapterNo] ?? 0, earned);

        if (nextStudent) {
          const prevRecordedScore = nextStudent.chapterScores[chapterNo];
          const scoreChanged = prevRecordedScore !== summary.pct;
          nextStudent = {
            ...nextStudent,
            chapterScores: {
              ...nextStudent.chapterScores,
              [chapterNo]: summary.pct,
            },
            lastActive: 'Just now',
            status: 'active',
            activity: scoreChanged
              ? [
                  {
                    label: `Scored ${summary.pct}% on Unit 1 Chapter ${chapterNo} Quiz: ${chapterData.shortTitle}`,
                    time: 'Just now',
                    icon: 'quiz' as const,
                  },
                  ...nextStudent.activity,
                ].slice(0, 20)
              : nextStudent.activity,
          };
        }
      }

      nextProgress = {
        ...nextProgress,
        chapterQuizProgress: nextChapterQuizProgress,
        optionalQuizPoints: nextOptPts,
      };
    } else if (body.action === 'gate_attempt') {
      const exam = getGateExamById(body.gateId);
      if (!exam) {
        return { store, result: { status: 400, error: 'Unknown gate-pass assessment.' } };
      }
      const cur = nextProgress.gateAttempts[exam.id] ?? {
        attemptsCount: 0,
        attemptSeed: 0,
        firstAttemptScore: null,
        bestScore: 0,
        lastScore: null,
        passed: false,
        passedOnFirstTry: false,
        pointsAwarded: 0,
      };

      if (!isStaff && cur.attemptsCount >= store.policies.maxQuizAttempts && !cur.passed) {
        return {
          store,
          result: {
            status: 403,
            error: `Maximum quiz attempts (${store.policies.maxQuizAttempts}) reached. Contact an Admin to reset attempts.`,
          },
        };
      }

      const questions = getGateQuestions(exam, cur.attemptSeed);
      const graded = getGateScoreSummary(
        questions,
        body.selected && typeof body.selected === 'object' ? body.selected : {},
        true,
        store.policies.passPercentage,
      );

      const nextAttempts = cur.attemptsCount + 1;
      const isFirst = cur.firstAttemptScore === null;
      const nextPassedOnFirst = isFirst ? graded.passed : cur.passedOnFirstTry;
      const nextPoints = graded.passed
        ? Math.max(cur.pointsAwarded, nextPassedOnFirst ? 75 : 50)
        : cur.pointsAwarded;

      nextProgress = {
        ...nextProgress,
        gateAttempts: {
          ...nextProgress.gateAttempts,
          [exam.id]: {
            attemptsCount: nextAttempts,
            attemptSeed: cur.attemptSeed,
            firstAttemptScore: isFirst ? graded.pct : cur.firstAttemptScore,
            bestScore: Math.max(cur.bestScore, graded.pct),
            lastScore: graded.pct,
            passed: cur.passed || graded.passed,
            passedOnFirstTry: nextPassedOnFirst,
            pointsAwarded: nextPoints,
          },
        },
      };

      if (nextStudent) {
        nextStudent = {
          ...nextStudent,
          lastActive: 'Just now',
          status: 'active',
          activity: [
            {
              label: `${graded.passed ? 'Passed' : 'Attempted'} ${exam.title} (${graded.pct}%)`,
              time: 'Just now',
              icon: 'quiz' as const,
            },
            ...nextStudent.activity,
          ].slice(0, 20),
        };
      }
    } else if (body.action === 'gate_retry') {
      const exam = getGateExamById(body.gateId);
      if (!exam) {
        return { store, result: { status: 400, error: 'Unknown gate-pass assessment.' } };
      }
      const cur = nextProgress.gateAttempts[exam.id] ?? {
        attemptsCount: 0,
        attemptSeed: 0,
        firstAttemptScore: null,
        bestScore: 0,
        lastScore: null,
        passed: false,
        passedOnFirstTry: false,
        pointsAwarded: 0,
      };
      if (!isStaff && cur.attemptsCount >= store.policies.maxQuizAttempts && !cur.passed) {
        return {
          store,
          result: {
            status: 403,
            error: `Maximum quiz attempts (${store.policies.maxQuizAttempts}) reached. Contact an Admin to reset attempts.`,
          },
        };
      }
      nextProgress = {
        ...nextProgress,
        gateAttempts: {
          ...nextProgress.gateAttempts,
          [exam.id]: {
            ...cur,
            attemptSeed: cur.attemptSeed + 1,
          },
        },
      };
    } else if (body.action === 'lesson_rating') {
      const courseId = cleanText(body.courseId, 60) || 'gdt-fundamentals';
      const chapterNo = Number(body.chapterNo);
      const starsNum = Math.round(Number(body.stars));
      if (!Number.isFinite(chapterNo) || chapterNo < 1 || starsNum < 1 || starsNum > 5) {
        return { store, result: { status: 400, error: 'Invalid rating value.' } };
      }
      const stars = starsNum as LessonRatingValue;
      const comment = cleanText(body.comment, 500) || undefined;
      const now = new Date().toISOString();
      const prevCourseRatings = nextProgress.lessonRatings[courseId] ?? {};
      const existing = prevCourseRatings[chapterNo];

      nextProgress = {
        ...nextProgress,
        lessonRatings: {
          ...nextProgress.lessonRatings,
          [courseId]: {
            ...prevCourseRatings,
            [chapterNo]: {
              stars,
              comment,
              submittedAt: existing?.submittedAt ?? now,
              updatedAt: now,
            },
          },
        },
      };

      if (nextStudent) {
        nextStudent = {
          ...nextStudent,
          lastActive: 'Just now',
          activity: [
            {
              label: `Rated Chapter ${String(chapterNo).padStart(2, '0')} (${stars}★)`,
              time: 'Just now',
              icon: 'lesson' as const,
            },
            ...nextStudent.activity,
          ].slice(0, 20),
        };
      }
    }

    const nextStudents = [...store.students];
    if (studentIdx >= 0 && nextStudent) {
      nextStudents[studentIdx] = syncStudentDerivedMetrics(
        nextStudent,
        nextProgress,
        store.policies.passPercentage,
        store.policies.practicalRequired,
      );
    }

    const nextStore = {
      ...store,
      students: nextStudents,
      learnerProgressByUser: {
        ...store.learnerProgressByUser,
        [user.id]: nextProgress,
      },
    };

    return {
      store: nextStore,
      result: { status: 200, state: buildScopedStateForUser(nextStore, user) },
    };
  });

  if ('error' in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }
  return NextResponse.json(outcome.state, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
