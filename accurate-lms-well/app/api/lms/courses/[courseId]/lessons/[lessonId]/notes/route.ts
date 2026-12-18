import { NextRequest, NextResponse } from 'next/server';
import {
  forwardToPythonApi,
  requireLearnerSession,
  signInternalAssertion,
  validateLearnerCourseLessonAccess,
} from '../../../../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type RouteContext = {
  params: Promise<{ courseId: string; lessonId: string }>;
};

export async function GET(req: NextRequest, context: RouteContext) {
  const auth = await requireLearnerSession(req);
  if ('response' in auth) return auth.response;

  const { courseId, lessonId } = await context.params;
  const access = validateLearnerCourseLessonAccess(auth.user, courseId, lessonId);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  let token: string;
  try {
    token = signInternalAssertion(auth.user, { courseId, lessonId });
  } catch {
    return NextResponse.json(
      { error: 'Internal authentication bridge is not configured.' },
      { status: 500 },
    );
  }

  const limit = req.nextUrl.searchParams.get('limit');
  const offset = req.nextUrl.searchParams.get('offset');
  const qs = new URLSearchParams();
  if (limit) qs.set('limit', limit);
  if (offset) qs.set('offset', offset);
  const queryStr = qs.toString() ? `?${qs.toString()}` : '';

  return forwardToPythonApi(
    `/api/v1/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes${queryStr}`,
    { method: 'GET', token },
  );
}

export async function POST(req: NextRequest, context: RouteContext) {
  const auth = await requireLearnerSession(req, { requireSameOrigin: true });
  if ('response' in auth) return auth.response;

  const { courseId, lessonId } = await context.params;
  const access = validateLearnerCourseLessonAccess(auth.user, courseId, lessonId);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  let token: string;
  try {
    token = signInternalAssertion(auth.user, { courseId, lessonId });
  } catch {
    return NextResponse.json(
      { error: 'Internal authentication bridge is not configured.' },
      { status: 500 },
    );
  }

  return forwardToPythonApi(
    `/api/v1/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes`,
    { method: 'POST', token, body },
  );
}
