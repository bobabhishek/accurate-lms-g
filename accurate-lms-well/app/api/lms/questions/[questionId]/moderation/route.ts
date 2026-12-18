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
    allowedRoles: ['tutor', 'admin'],
  });
  if ('response' in session) return session.response;

  const { questionId } = context.params;
  let body: { moderation_status?: string };
  try {
    body = (await req.json()) as { moderation_status?: string };
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: QA_PRIVATE_HEADERS },
    );
  }

  const { token } = await buildQaAssertionContext(session.user, { questionId });
  return forwardToPythonApi(`/api/v1/questions/${encodeURIComponent(questionId)}/moderation`, {
    method: 'PATCH',
    token,
    body: { moderation_status: body.moderation_status },
  });
}
