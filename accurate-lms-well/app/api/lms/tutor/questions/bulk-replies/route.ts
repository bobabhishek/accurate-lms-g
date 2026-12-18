import { NextRequest, NextResponse } from 'next/server';
import {
  QA_PRIVATE_HEADERS,
  buildQaAssertionContext,
  forwardToPythonApi,
  requireAuthenticatedSession,
} from '../../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const session = await requireAuthenticatedSession(req, {
    requireSameOrigin: true,
    allowedRoles: ['tutor'],
  });
  if ('response' in session) return session.response;

  let body: { question_ids?: unknown; content?: unknown };
  try {
    body = (await req.json()) as { question_ids?: unknown; content?: unknown };
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: QA_PRIVATE_HEADERS },
    );
  }

  const { token } = await buildQaAssertionContext(session.user, {});
  return forwardToPythonApi('/api/v1/tutor/questions/bulk-replies', {
    method: 'POST',
    token,
    body: {
      question_ids: body.question_ids,
      content: body.content,
    },
  });
}
