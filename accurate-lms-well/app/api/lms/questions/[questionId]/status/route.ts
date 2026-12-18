import { NextRequest, NextResponse } from 'next/server';
import {
  QA_PRIVATE_HEADERS,
  buildQaAssertionContext,
  forwardToPythonApi,
  requireAuthenticatedSession,
} from '../../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function PATCH(
  req: NextRequest,
  context: { params: { questionId: string } },
) {
  const session = await requireAuthenticatedSession(req, {
    requireSameOrigin: true,
    allowedRoles: ['learner', 'tutor'],
  });
  if ('response' in session) return session.response;

  const { questionId } = context.params;
  let body: { status?: string; courseId?: string };
  try {
    body = (await req.json()) as { status?: string; courseId?: string };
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

  return forwardToPythonApi(`/api/v1/questions/${encodeURIComponent(questionId)}/status`, {
    method: 'PATCH',
    token,
    body: { status: body.status },
  });
}
