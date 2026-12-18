import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getCourse, trainingBatches } from './data';
import type { PublicAccountUser } from './lms-accounts';
import { getServerSessionUser } from './lms-auth';
import {
  readLmsStore,
  resolveCourseAssignedTutorIds,
  resolveLearnerBatchEligibility,
} from './lms-server';

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function getInternalAuthConfig() {
  const baseUrl = (process.env.PYTHON_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
  const secret = process.env.INTERNAL_AUTH_SECRET || '';
  const issuer = process.env.INTERNAL_AUTH_ISSUER || 'accurate-lms-nextjs';
  const audience = process.env.INTERNAL_AUTH_AUDIENCE || 'accurate-lms-python-api';
  return { baseUrl, secret, issuer, audience };
}

export function validateSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  const referer = req.headers.get('referer');
  const expectedOrigin = req.nextUrl.origin;

  if (origin) {
    return origin === expectedOrigin;
  }
  if (referer) {
    try {
      return new URL(referer).origin === expectedOrigin;
    } catch {
      return false;
    }
  }
  // Reject state-changing requests without Origin or Referer
  return false;
}

export function signInternalAssertion(
  user: PublicAccountUser,
  scope: {
    courseId?: string;
    lessonId?: string;
    noteId?: string;
    batchId?: string;
    questionId?: string;
    courseAssignedTutorIds?: string[];
    eligibleBatchIds?: string[];
    batchEntitled?: boolean;
  },
): string {
  const { secret, issuer, audience } = getInternalAuthConfig();
  if (!secret || secret.length < 32) {
    throw new Error('INTERNAL_AUTH_SECRET is not configured on the Next.js server.');
  }

  const now = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadObj: Record<string, unknown> = {
    sub: user.id,
    name: user.name,
    role: user.role,
    iss: issuer,
    aud: audience,
    iat: now,
    exp: now + 60,
    jti: crypto.randomUUID(),
    enrolled_course_ids: user.enrolledCourseIds ?? [],
    assigned_course_ids: user.assignedCourseIds ?? [],
  };
  if (scope.courseId !== undefined) payloadObj.course_id = scope.courseId;
  if (scope.lessonId !== undefined) payloadObj.lesson_id = scope.lessonId;
  if (scope.noteId !== undefined) payloadObj.note_id = scope.noteId;
  if (scope.batchId !== undefined) payloadObj.batch_id = scope.batchId;
  if (scope.questionId !== undefined) payloadObj.question_id = scope.questionId;
  if (scope.courseAssignedTutorIds !== undefined) {
    payloadObj.course_assigned_tutor_ids = scope.courseAssignedTutorIds;
  }
  if (scope.eligibleBatchIds !== undefined) {
    payloadObj.eligible_batch_ids = scope.eligibleBatchIds;
  }
  if (scope.batchEntitled !== undefined) {
    payloadObj.batch_entitled = scope.batchEntitled;
  }

  const payload = toBase64Url(JSON.stringify(payloadObj));
  const signingInput = `${header}.${payload}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${signature}`;
}

export function validateLearnerCourseLessonAccess(
  user: PublicAccountUser,
  courseId: string,
  lessonId: string,
): { ok: true } | { ok: false; status: number; error: string } {
  if (user.role !== 'learner') {
    return {
      ok: false,
      status: 403,
      error: 'Personal notes are private to learners.',
    };
  }

  const course = getCourse(courseId);
  if (!course) {
    return { ok: false, status: 404, error: 'Course not found.' };
  }

  const enrolled = user.enrolledCourseIds ?? [];
  if (!enrolled.includes(courseId)) {
    return {
      ok: false,
      status: 403,
      error: 'You are not enrolled in this course.',
    };
  }

  const lesson = course.lessons.find(
    (l) => l.no === lessonId || String(Number(l.no)) === String(Number(lessonId)),
  );
  if (!lesson || !lesson.videoUrl) {
    return { ok: false, status: 404, error: 'Video lesson not found.' };
  }

  return { ok: true };
}

const PRIVATE_NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  Pragma: 'no-cache',
  Vary: 'Cookie',
} as const;

export async function requireLearnerSession(
  req: NextRequest,
  options?: { requireSameOrigin?: boolean },
): Promise<{ user: PublicAccountUser } | { response: NextResponse }> {
  if (options?.requireSameOrigin && !validateSameOrigin(req)) {
    return {
      response: NextResponse.json(
        { error: 'Cross-origin request rejected.' },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
      ),
    };
  }

  const user = await getServerSessionUser(req);
  if (!user) {
    return {
      response: NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS },
      ),
    };
  }

  if (user.role !== 'learner') {
    return {
      response: NextResponse.json(
        { error: 'Personal notes are accessible only to learners.' },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
      ),
    };
  }

  return { user };
}

export async function requireAuthenticatedSession(
  req: NextRequest,
  options?: { requireSameOrigin?: boolean; allowedRoles?: Array<'learner' | 'tutor' | 'admin'> },
): Promise<{ user: PublicAccountUser } | { response: NextResponse }> {
  if (options?.requireSameOrigin && !validateSameOrigin(req)) {
    return {
      response: NextResponse.json(
        { error: 'Cross-origin request rejected.' },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
      ),
    };
  }

  const user = await getServerSessionUser(req);
  if (!user) {
    return {
      response: NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS },
      ),
    };
  }

  if (options?.allowedRoles && !options.allowedRoles.includes(user.role)) {
    return {
      response: NextResponse.json(
        { error: 'You do not have permission to perform this action.' },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
      ),
    };
  }

  return { user };
}

export async function buildQaAssertionContext(
  user: PublicAccountUser,
  scope: {
    courseId?: string;
    lessonId?: string;
    batchId?: string;
    questionId?: string;
  },
): Promise<{
  token: string;
  courseAssignedTutorIds: string[];
  eligibleBatchIds: string[];
  batchEntitled: boolean;
}> {
  const store = await readLmsStore();
  const courseAssignedTutorIds = scope.courseId
    ? resolveCourseAssignedTutorIds(store, scope.courseId)
    : [];

  let eligibleBatchIds: string[] = [];
  let batchEntitled = false;
  if (user.role === 'learner' && scope.courseId) {
    const eligibility = resolveLearnerBatchEligibility(store, user, scope.courseId);
    eligibleBatchIds = eligibility.eligibleBatchIds;
    batchEntitled = eligibility.entitled;
  }

  const token = signInternalAssertion(user, {
    ...scope,
    courseAssignedTutorIds,
    eligibleBatchIds,
    batchEntitled,
  });

  return { token, courseAssignedTutorIds, eligibleBatchIds, batchEntitled };
}

export async function validateCourseBatchAccess(
  user: PublicAccountUser,
  courseId: string,
  batchId: string,
): Promise<
  | { ok: true; courseAssignedTutorIds: string[]; eligibleBatchIds: string[]; batchEntitled: boolean }
  | { ok: false; status: number; error: string }
> {
  const course = getCourse(courseId);
  if (!course) {
    return { ok: false, status: 404, error: 'Course not found.' };
  }
  const batch = trainingBatches.find((b) => b.id === batchId);
  if (!batch) {
    return { ok: false, status: 404, error: 'Batch not found.' };
  }

  const store = await readLmsStore();
  const courseAssignedTutorIds = resolveCourseAssignedTutorIds(store, courseId);

  if (user.role === 'tutor') {
    if (!(user.assignedCourseIds ?? []).includes(courseId)) {
      return { ok: false, status: 403, error: 'You are not assigned to this course.' };
    }
    return { ok: true, courseAssignedTutorIds, eligibleBatchIds: [], batchEntitled: false };
  }

  if (user.role === 'admin') {
    return { ok: true, courseAssignedTutorIds, eligibleBatchIds: [], batchEntitled: false };
  }

  const eligibility = resolveLearnerBatchEligibility(store, user, courseId);
  if (!eligibility.entitled || !eligibility.eligibleBatchIds.includes(batchId)) {
    return {
      ok: false,
      status: 403,
      error: eligibility.reason || 'Private Batch Q&A is restricted to eligible enrolled batch members.',
    };
  }

  return {
    ok: true,
    courseAssignedTutorIds,
    eligibleBatchIds: eligibility.eligibleBatchIds,
    batchEntitled: true,
  };
}

export const QA_PRIVATE_HEADERS = PRIVATE_NO_STORE_HEADERS;

export async function forwardToPythonApi(
  path: string,
  init: {
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    token: string;
    body?: unknown;
  },
): Promise<NextResponse> {
  const { baseUrl } = getInternalAuthConfig();
  const targetUrl = `${baseUrl}${path}`;

  try {
    const res = await fetch(targetUrl, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${init.token}`,
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
    });

    if (res.status === 204) {
      return new NextResponse(null, {
        status: 204,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { detail: 'Unexpected response from notes service.' };
    }

    return NextResponse.json(data, {
      status: res.status,
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      { detail: 'Personal Notes backend service is currently unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}

