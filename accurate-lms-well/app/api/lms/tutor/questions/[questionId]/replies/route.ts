import { NextRequest, NextResponse } from 'next/server';
import {
  QA_PRIVATE_HEADERS,
  buildQaAssertionContext,
  forwardToPythonApi,
  requireAuthenticatedSession,
} from '../../../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  context: { params: { questionId: string } },
) {
  const session = await requireAuthenticatedSession(req, {
    requireSameOrigin: true,
    allowedRoles: ['tutor'],
  });
  if ('response' in session) return session.response;

  const { questionId } = context.params;
  let body: { content?: string };
  try {
    body = (await req.json()) as { content?: string };
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: QA_PRIVATE_HEADERS },
    );
  }

  const { token } = await buildQaAssertionContext(session.user, { questionId });
  return forwardToPythonApi(
    `/api/v1/tutor/questions/${encodeURIComponent(questionId)}/replies`,
    {
      method: 'POST',
      token,
      body: { content: body.content },
    },
  );
}
