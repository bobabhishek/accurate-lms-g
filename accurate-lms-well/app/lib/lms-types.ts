import type {
  AdminPolicySettings,
  AuditLogEntry,
  CourseRatingSummary,
  Student,
  VideoLanguage,
} from './data';
import type { PublicAccountUser, StoredAccount } from './lms-accounts';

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

export type ChapterQuizAttemptState = {
  selected: Record<number, number>;
  checked: Record<number, boolean>;
};

export type ServerLearnerProgressRecord = {
  preferredLanguage: VideoLanguage;
  courses: Record<string, CourseProgressRecord>;
  optionalQuizPoints: Record<number, number>;
  chapterQuizProgress: Record<number, ChapterQuizAttemptState>;
  gateAttempts: Record<string, GateAttemptRecord>;
  lessonRatings: Record<string, Record<number, LessonRatingRecord>>;
};

export type TutorProfile = {
  id: string;
  name: string;
  email: string;
  title: string;
  avatar: string;
  assignedCourseIds: string[];
};

export type TutorStudentNote = {
  id: string;
  studentId: string;
  courseId: string;
  note: string;
  createdAt: string;
  author: string;
  authorId: string;
};

export type BatchQaEntitlementOverride = {
  batchId: string;
  courseIds: string[];
  revoked?: boolean;
  updatedAt: string;
  updatedBy: string;
};

export type LmsStore = {
  students: Student[];
  tutors: TutorProfile[];
  policies: AdminPolicySettings;
  tutorNotes: TutorStudentNote[];
  auditLogs: AuditLogEntry[];
  registeredUsers: StoredAccount[];
  learnerProgressByUser: Record<string, ServerLearnerProgressRecord>;
  batchQaEntitlements?: Record<string, BatchQaEntitlementOverride>;
  routingSync?: {
    synced: boolean;
    updatedQuestions?: number;
    error?: string;
  };
  updatedAt: string;
};

export type ScopedLmsStateResponse = {
  user: PublicAccountUser;
  policies: AdminPolicySettings;
  students: Student[];
  tutors: TutorProfile[];
  tutorNotes: TutorStudentNote[];
  auditLogs: AuditLogEntry[];
  learnerProgress: ServerLearnerProgressRecord;
  courseRatings: Record<string, CourseRatingSummary>;
  chapterRatings: Record<string, Record<number, CourseRatingSummary>>;
  batchQaEntitlements?: Record<string, BatchQaEntitlementOverride>;
  routingSync?: {
    synced: boolean;
    updatedQuestions?: number;
    error?: string;
  };
  updatedAt: string;
};
