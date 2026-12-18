import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  computeRatingSummary,
  courses,
  defaultPolicySettings,
  getCourse,
  initialAuditLogs,
  students as initialStudents,
  trainingBatches,
  type CourseRatingSummary,
  type StarDistribution,
  type Student,
} from './data';
import { DEMO_ACCOUNTS, type PublicAccountUser } from './lms-accounts';
import type {
  ChapterQuizAttemptState,
  GateAttemptRecord,
  LessonRatingValue,
  LmsStore,
  ScopedLmsStateResponse,
  ServerLearnerProgressRecord,
  TutorProfile,
} from './lms-types';
import { UNIT1_GATE_EXAMS, getGateExamById } from './unit1-quizzes-data';

const DATA_DIR = path.join(process.cwd(), '.lms-data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const SECRET_PATH = path.join(DATA_DIR, '.session-secret');

let writeQueue: Promise<unknown> = Promise.resolve();
let cachedSecret: string | null = null;

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => undefined);
  return next;
}

async function ensureDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function getSessionSecret(): Promise<string> {
  if (process.env.LMS_SESSION_SECRET) {
    return process.env.LMS_SESSION_SECRET;
  }
  if (cachedSecret) return cachedSecret;
  await ensureDir();
  try {
    const existing = (await fs.readFile(SECRET_PATH, 'utf8')).trim();
    if (existing.length >= 32) {
      cachedSecret = existing;
      return existing;
    }
  } catch {
    // Generate a new secret file if missing.
  }
  const generated = crypto.randomBytes(32).toString('hex');
  await fs.writeFile(SECRET_PATH, generated, 'utf8');
  cachedSecret = generated;
  return generated;
}

export function createEmptyLearnerProgress(): ServerLearnerProgressRecord {
  return {
    preferredLanguage: 'en',
    courses: {},
    optionalQuizPoints: {},
    chapterQuizProgress: {},
    gateAttempts: {},
    lessonRatings: {},
  };
}

function buildSeedTutors(): TutorProfile[] {
  return DEMO_ACCOUNTS.filter((acc) => acc.role === 'tutor').map((acc) => ({
    id: acc.id,
    name: acc.name,
    email: acc.email,
    title: acc.title,
    avatar: acc.avatar,
    assignedCourseIds: acc.assignedCourseIds ?? ['gdt-fundamentals'],
  }));
}

export function createSeedLmsStore(): LmsStore {
  return {
    students: JSON.parse(JSON.stringify(initialStudents)) as Student[],
    tutors: buildSeedTutors(),
    policies: { ...defaultPolicySettings },
    tutorNotes: [],
    auditLogs: JSON.parse(JSON.stringify(initialAuditLogs)),
    registeredUsers: [],
    learnerProgressByUser: {},
    updatedAt: new Date().toISOString(),
  };
}

function normalizeLearnerProgressRecord(
  raw?: Partial<ServerLearnerProgressRecord>,
): ServerLearnerProgressRecord {
  const empty = createEmptyLearnerProgress();
  if (!raw || typeof raw !== 'object') return empty;
  return {
    preferredLanguage:
      raw.preferredLanguage === 'kn' || raw.preferredLanguage === 'mr'
        ? raw.preferredLanguage
        : 'en',
    courses: raw.courses && typeof raw.courses === 'object' ? raw.courses : {},
    optionalQuizPoints:
      raw.optionalQuizPoints && typeof raw.optionalQuizPoints === 'object'
        ? raw.optionalQuizPoints
        : {},
    chapterQuizProgress:
      raw.chapterQuizProgress && typeof raw.chapterQuizProgress === 'object'
        ? (raw.chapterQuizProgress as Record<number, ChapterQuizAttemptState>)
        : {},
    gateAttempts:
      raw.gateAttempts && typeof raw.gateAttempts === 'object'
        ? (raw.gateAttempts as Record<string, GateAttemptRecord>)
        : {},
    lessonRatings:
      raw.lessonRatings && typeof raw.lessonRatings === 'object' ? raw.lessonRatings : {},
  };
}

function normalizeStore(parsed: Partial<LmsStore>): LmsStore {
  const seed = createSeedLmsStore();
  const rawProgress =
    parsed.learnerProgressByUser && typeof parsed.learnerProgressByUser === 'object'
      ? parsed.learnerProgressByUser
      : {};
  const normalizedProgress: Record<string, ServerLearnerProgressRecord> = {};
  for (const [uid, rec] of Object.entries(rawProgress)) {
    normalizedProgress[uid] = normalizeLearnerProgressRecord(rec);
  }

  return {
    students: Array.isArray(parsed.students) && parsed.students.length > 0 ? parsed.students : seed.students,
    tutors: Array.isArray(parsed.tutors) && parsed.tutors.length > 0 ? parsed.tutors : seed.tutors,
    policies: parsed.policies ? { ...defaultPolicySettings, ...parsed.policies } : seed.policies,
    tutorNotes: Array.isArray(parsed.tutorNotes) ? parsed.tutorNotes : [],
    auditLogs: Array.isArray(parsed.auditLogs) && parsed.auditLogs.length > 0 ? parsed.auditLogs : seed.auditLogs,
    registeredUsers: Array.isArray(parsed.registeredUsers) ? parsed.registeredUsers : [],
    learnerProgressByUser: normalizedProgress,
    batchQaEntitlements:
      parsed.batchQaEntitlements && typeof parsed.batchQaEntitlements === 'object'
        ? parsed.batchQaEntitlements
        : {},
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
  };
}

export async function readLmsStore(): Promise<LmsStore> {
  await ensureDir();
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    return normalizeStore(JSON.parse(raw) as Partial<LmsStore>);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      const initial = createSeedLmsStore();
      await fs.writeFile(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    throw err;
  }
}

export async function mutateLmsStore<T>(
  mutator: (store: LmsStore) => Promise<{ store: LmsStore; result: T }> | { store: LmsStore; result: T },
): Promise<T> {
  return enqueue(async () => {
    const current = await readLmsStore();
    const { store: next, result } = await mutator(current);
    next.updatedAt = new Date().toISOString();
    const tmpPath = `${STORE_PATH}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(next, null, 2), 'utf8');
    await fs.rename(tmpPath, STORE_PATH);
    return result;
  });
}

export function computeAggregatedCourseRatings(
  store: LmsStore,
): {
  courseRatings: Record<string, CourseRatingSummary>;
  chapterRatings: Record<string, Record<number, CourseRatingSummary>>;
} {
  const courseRatings: Record<string, CourseRatingSummary> = {};
  const chapterRatings: Record<string, Record<number, CourseRatingSummary>> = {};

  for (const course of courses) {
    const baseDist = course.ratingSummary?.starDistribution;
    const dist: StarDistribution = {
      5: baseDist?.[5] ?? 0,
      4: baseDist?.[4] ?? 0,
      3: baseDist?.[3] ?? 0,
      2: baseDist?.[2] ?? 0,
      1: baseDist?.[1] ?? 0,
    };

    const perChapterDist: Record<number, StarDistribution> = {};
    for (const lesson of course.lessons) {
      const chNo = Number(lesson.no);
      const lb = lesson.ratingSummary?.starDistribution;
      perChapterDist[chNo] = {
        5: lb?.[5] ?? 0,
        4: lb?.[4] ?? 0,
        3: lb?.[3] ?? 0,
        2: lb?.[2] ?? 0,
        1: lb?.[1] ?? 0,
      };
    }

    for (const userProgress of Object.values(store.learnerProgressByUser)) {
      const ratingsForCourse = userProgress.lessonRatings?.[course.id];
      if (!ratingsForCourse) continue;
      for (const [chKey, rec] of Object.entries(ratingsForCourse)) {
        if (!rec || rec.stars < 1 || rec.stars > 5) continue;
        const stars = rec.stars as LessonRatingValue;
        dist[stars] += 1;
        const chNo = Number(chKey);
        if (!perChapterDist[chNo]) {
          perChapterDist[chNo] = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        }
        perChapterDist[chNo][stars] += 1;
      }
    }

    courseRatings[course.id] = computeRatingSummary(dist);
    chapterRatings[course.id] = {};
    for (const [chKey, chDist] of Object.entries(perChapterDist)) {
      chapterRatings[course.id][Number(chKey)] = computeRatingSummary(chDist);
    }
  }

  return { courseRatings, chapterRatings };
}

export function getCompletedChapterSet(
  student: Student | undefined,
  progressRec: ServerLearnerProgressRecord,
  courseId: string,
): Set<number> {
  const set = new Set<number>(student?.completedLessons?.[courseId] ?? []);
  const chapters = progressRec.courses[courseId]?.chapters ?? {};
  for (const [chKey, chProg] of Object.entries(chapters)) {
    const num = Number(chKey);
    if (chProg.videoCompleted) {
      set.add(num);
    } else if (chProg.explicitlyUnmarked) {
      set.delete(num);
    }
  }
  return set;
}

export function isGateClearedForStudent(
  student: Student | undefined,
  progressRec: ServerLearnerProgressRecord,
  courseId: string,
  gateId: string,
): boolean {
  if (progressRec.gateAttempts[gateId]?.passed) return true;
  const exam = getGateExamById(gateId);
  if (exam?.unlocksChapter !== null && exam?.unlocksChapter !== undefined) {
    return Boolean(student?.completedLessons?.[courseId]?.includes(exam.unlocksChapter));
  }
  return false;
}

export function syncStudentDerivedMetrics(
  student: Student,
  progressRec: ServerLearnerProgressRecord,
  passPercentage: number,
  practicalRequired: boolean,
): Student {
  const courseId = 'gdt-fundamentals';
  const course = getCourse(courseId);
  const totalChapters = course?.lessons.length ?? 9;
  const videoChaptersCount = course?.lessons.filter((l) => Boolean(l.videoUrl)).length ?? 8;

  const completedSet = getCompletedChapterSet(student, progressRec, courseId);
  const completedLessonsList = Array.from(completedSet).sort((a, b) => a - b);
  const progressPct = totalChapters > 0 ? Math.round((completedLessonsList.length / totalChapters) * 100) : 0;

  const chapterScoreValues = Object.values(student.chapterScores).filter(
    (v): v is number => typeof v === 'number' && v >= 0,
  );
  const gateScores = Object.values(progressRec.gateAttempts)
    .map((g) => g.bestScore)
    .filter((v) => typeof v === 'number' && v > 0);
  const allScoreValues = [...chapterScoreValues, ...gateScores];
  const avgScore =
    allScoreValues.length > 0
      ? Math.round(allScoreValues.reduce((a, b) => a + b, 0) / allScoreValues.length)
      : student.scores[courseId] ?? 0;

  const gateAttemptsTotal = Object.values(progressRec.gateAttempts).reduce(
    (sum, g) => sum + g.attemptsCount,
    0,
  );
  const gatePassedCount = UNIT1_GATE_EXAMS.filter((g) =>
    isGateClearedForStudent(student, progressRec, courseId, g.id),
  ).length;
  const allGatesPassed = gatePassedCount >= UNIT1_GATE_EXAMS.length;

  const passedChaptersCount = chapterScoreValues.filter((sc) => sc >= passPercentage).length;
  const totalGradedCount = chapterScoreValues.length + Object.keys(progressRec.gateAttempts).length;
  const passedGradedCount =
    passedChaptersCount +
    Object.values(progressRec.gateAttempts).filter((g) => g.passedOnFirstTry || g.passed).length;

  const firstAttemptPassRate =
    totalGradedCount > 0
      ? Math.round((passedGradedCount / totalGradedCount) * 100)
      : student.firstAttemptPassRate;

  const optPts = Object.values(progressRec.optionalQuizPoints).reduce((s, p) => s + p, 0);
  const gatePts = Object.values(progressRec.gateAttempts).reduce((s, g) => s + g.pointsAwarded, 0);
  const ratingPts = Object.values(progressRec.lessonRatings).reduce(
    (s, chs) => s + Object.keys(chs).length * 5,
    0,
  );

  const allVideosDone = completedLessonsList.length >= videoChaptersCount;
  const practicalSatisfied = !practicalRequired || student.practicalStatus === 'verified';
  const eligibleForCert =
    allVideosDone && allGatesPassed && avgScore >= passPercentage && practicalSatisfied;

  let nextCertStatus = student.certificateStatus;
  if (eligibleForCert && nextCertStatus === 'in_progress') {
    nextCertStatus = 'pending_approval';
  }

  const nextProjectedWindow =
    nextCertStatus === 'issued'
      ? ('certified' as const)
      : nextCertStatus === 'pending_approval' || progressPct >= 75
      ? ('1-2_weeks' as const)
      : student.projectedCertWindow;

  return {
    ...student,
    completedLessons: {
      ...student.completedLessons,
      [courseId]: completedLessonsList,
    },
    progress: {
      ...student.progress,
      [courseId]: progressPct,
    },
    scores: {
      ...student.scores,
      [courseId]: avgScore,
    },
    quizAttempts: Math.max(student.quizAttempts, chapterScoreValues.length + gateAttemptsTotal),
    firstAttemptPassRate,
    leaderboardPoints: Math.max(student.leaderboardPoints, optPts + gatePts + ratingPts),
    certificateStatus: nextCertStatus,
    projectedCertWindow: nextProjectedWindow,
  };
}

export function buildScopedStateForUser(
  store: LmsStore,
  user: PublicAccountUser,
): ScopedLmsStateResponse {
  const { courseRatings, chapterRatings } = computeAggregatedCourseRatings(store);
  const learnerProgress =
    store.learnerProgressByUser[user.id] ?? createEmptyLearnerProgress();

  if (user.role === 'admin') {
    return {
      user,
      policies: store.policies,
      students: store.students,
      tutors: store.tutors,
      tutorNotes: store.tutorNotes,
      auditLogs: store.auditLogs,
      learnerProgress,
      courseRatings,
      chapterRatings,
      batchQaEntitlements: store.batchQaEntitlements ?? {},
      updatedAt: store.updatedAt,
    };
  }

  if (user.role === 'tutor') {
    const tutorProfile = store.tutors.find((t) => t.id === user.id);
    const assignedIds = new Set(tutorProfile?.assignedCourseIds ?? user.assignedCourseIds ?? []);
    const scopedStudents = store.students.filter((s) =>
      s.enrolledCourses.some((cid) => assignedIds.has(cid)),
    );
    const scopedNotes = store.tutorNotes.filter((n) => assignedIds.has(n.courseId));

    return {
      user: {
        ...user,
        assignedCourseIds: Array.from(assignedIds),
      },
      policies: store.policies,
      students: scopedStudents,
      tutors: tutorProfile ? [tutorProfile] : [],
      tutorNotes: scopedNotes,
      auditLogs: [],
      learnerProgress,
      courseRatings,
      chapterRatings,
      updatedAt: store.updatedAt,
    };
  }

  // Learner role: strictly scoped to their own student record; NO private tutor notes or admin logs.
  const ownStudent = store.students.find(
    (s) => s.id === user.studentId || s.id === user.id || s.email.toLowerCase() === user.email.toLowerCase(),
  );

  return {
    user: {
      ...user,
      enrolledCourseIds: ownStudent?.enrolledCourses ?? user.enrolledCourseIds ?? ['gdt-fundamentals'],
    },
    policies: store.policies,
    students: ownStudent ? [ownStudent] : [],
    tutors: [],
    tutorNotes: [],
    auditLogs: [],
    learnerProgress,
    courseRatings,
    chapterRatings,
    updatedAt: store.updatedAt,
  };
}

export function cleanText(value: string | undefined | null, maxLength: number): string {
  if (!value) return '';
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function formatCurrentIstTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())} IST`;
}

export function resolveCourseAssignedTutorIds(store: LmsStore, courseId: string): string[] {
  return store.tutors
    .filter((t) => Array.isArray(t.assignedCourseIds) && t.assignedCourseIds.includes(courseId))
    .map((t) => t.id);
}

/**
 * Authoritative integration boundary for F-14 Batch Q&A eligibility.
 * Area 3 payment/entitlement is not yet implemented; until then, eligibility is
 * derived from verified cohort student membership + trainingBatches + optional
 * Admin batchQaEntitlements overrides, failing closed for free/unassigned users.
 */
export function resolveLearnerBatchEligibility(
  store: LmsStore,
  user: PublicAccountUser,
  courseId: string,
): { entitled: boolean; eligibleBatchIds: string[]; student?: Student; reason?: string } {
  if (user.role !== 'learner') {
    return { entitled: false, eligibleBatchIds: [], reason: 'Only learners hold batch memberships.' };
  }
  const student = store.students.find(
    (s) =>
      s.id === user.studentId ||
      s.id === user.id ||
      s.email.toLowerCase() === user.email.toLowerCase(),
  );
  if (!student) {
    return {
      entitled: false,
      eligibleBatchIds: [],
      reason: 'Free or unbatched accounts do not have private Batch Q&A access.',
    };
  }
  if (!student.enrolledCourses.includes(courseId)) {
    return {
      entitled: false,
      eligibleBatchIds: [],
      student,
      reason: 'You are not enrolled in this course.',
    };
  }

  const override = store.batchQaEntitlements?.[student.id];
  if (override?.revoked) {
    return {
      entitled: false,
      eligibleBatchIds: [],
      student,
      reason: 'Batch Q&A access has been revoked by an administrator.',
    };
  }

  const effectiveBatchId = override?.batchId || student.batchId;
  const validBatch = trainingBatches.some((b) => b.id === effectiveBatchId);
  if (!effectiveBatchId || !validBatch) {
    return {
      entitled: false,
      eligibleBatchIds: [],
      student,
      reason: 'No eligible paid or cohort batch membership found for this course.',
    };
  }

  if (override && override.courseIds.length > 0 && !override.courseIds.includes(courseId)) {
    return {
      entitled: false,
      eligibleBatchIds: [],
      student,
      reason: 'Batch Q&A entitlement does not cover this course.',
    };
  }

  return {
    entitled: true,
    eligibleBatchIds: [effectiveBatchId],
    student,
  };
}

export function formatTodayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
