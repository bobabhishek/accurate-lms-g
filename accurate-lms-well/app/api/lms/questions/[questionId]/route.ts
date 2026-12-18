import { NextRequest, NextResponse } from 'next/server';
import {
  QA_PRIVATE_HEADERS,
  buildQaAssertionContext,
  forwardToPythonApi,
  requireAuthenticatedSession,
} from '../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: { questionId: string } },
) {
  const session = await requireAuthenticatedSession(req);
  if ('response' in session) return session.response;

  const { questionId } = context.params;
  const courseId = req.nextUrl.searchParams.get('courseId') || 'gdt-fundamentals';
  const { token } = await buildQaAssertionContext(session.user, {
    courseId,
    questionId,
  });

  if (!questionId) {
    return NextResponse.json(
      { error: 'Question ID is required.' },
      { status: 400, headers: QA_PRIVATE_HEADERS },
    );
  }

  return forwardToPythonApi(`/api/v1/questions/${encodeURIComponent(questionId)}`, {
    method: 'GET',
    token,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: { questionId: string } },
) {
  const session = await requireAuthenticatedSession(req, {
    requireSameOrigin: true,
    allowedRoles: ['learner'],
  });
  if ('response' in session) return session.response;

  const { questionId } = context.params;
  let body: { title?: string | null; content?: string; timestamp_seconds?: number | null; courseId?: string };
  try {
    body = (await req.json()) as {
      title?: string | null;
      content?: string;
      timestamp_seconds?: number | null;
      courseId?: string;
    };
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: QA_PRIVATE_HEADERS },
    );
  }

  const courseId = typeof body.courseId === 'string' && body.courseId ? body.courseId : 'gdt-fundamentals';
  const { token } = await buildQaAssertionContext(session.user, {
    courseId,
    questionId,
  });

  const payload: Record<string, unknown> = {};
  if ('title' in body) payload.title = body.title;
  if ('content' in body) payload.content = body.content;
  if ('timestamp_seconds' in body) payload.timestamp_seconds = body.timestamp_seconds;

  return forwardToPythonApi(`/api/v1/questions/${encodeURIComponent(questionId)}`, {
    method: 'PATCH',
    token,
    body: payload,
  });
}
