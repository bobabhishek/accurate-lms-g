import { NextRequest, NextResponse } from 'next/server';
import {
  QA_PRIVATE_HEADERS,
  buildQaAssertionContext,
  forwardToPythonApi,
  requireLearnerSession,
  validateLearnerCourseLessonAccess,
} from '../../../../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: { courseId: string; lessonId: string } },
) {
  const session = await requireLearnerSession(req);
  if ('response' in session) return session.response;

  const { courseId, lessonId } = context.params;
  const access = validateLearnerCourseLessonAccess(session.user, courseId, lessonId);
  if (!access.ok) {
    return NextResponse.json(
      { error: access.error },
      { status: access.status, headers: QA_PRIVATE_HEADERS },
    );
  }

  const limit = req.nextUrl.searchParams.get('limit') || '20';
  const offset = req.nextUrl.searchParams.get('offset') || '0';
  const { token } = await buildQaAssertionContext(session.user, { courseId, lessonId });
  const query = new URLSearchParams({ limit, offset }).toString();

  return forwardToPythonApi(
    `/api/v1/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/questions?${query}`,
    { method: 'GET', token },
  );
}

export async function POST(
  req: NextRequest,
  context: { params: { courseId: string; lessonId: string } },
) {
  const session = await requireLearnerSession(req, { requireSameOrigin: true });
  if ('response' in session) return session.response;

  const { courseId, lessonId } = context.params;
  const access = validateLearnerCourseLessonAccess(session.user, courseId, lessonId);
  if (!access.ok) {
    return NextResponse.json(
      { error: access.error },
      { status: access.status, headers: QA_PRIVATE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: QA_PRIVATE_HEADERS },
    );
  }

  const { token } = await buildQaAssertionContext(session.user, { courseId, lessonId });
  return forwardToPythonApi(
    `/api/v1/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/questions`,
    { method: 'POST', token, body },
  );
}
