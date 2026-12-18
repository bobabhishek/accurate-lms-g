import { NextRequest, NextResponse } from 'next/server';
import {
  forwardToPythonApi,
  requireLearnerSession,
  signInternalAssertion,
} from '../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type RouteContext = {
  params: Promise<{ noteId: string }>;
};

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireLearnerSession(req, { requireSameOrigin: true });
  if ('response' in auth) return auth.response;

  const { noteId } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  let token: string;
  try {
    token = signInternalAssertion(auth.user, { noteId });
  } catch {
    return NextResponse.json(
      { error: 'Internal authentication bridge is not configured.' },
      { status: 500 },
    );
  }

  return forwardToPythonApi(`/api/v1/notes/${encodeURIComponent(noteId)}`, {
    method: 'PATCH',
    token,
    body,
  });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const auth = await requireLearnerSession(req, { requireSameOrigin: true });
  if ('response' in auth) return auth.response;

  const { noteId } = await context.params;
  let token: string;
  try {
    token = signInternalAssertion(auth.user, { noteId });
  } catch {
    return NextResponse.json(
      { error: 'Internal authentication bridge is not configured.' },
      { status: 500 },
    );
  }

  return forwardToPythonApi(`/api/v1/notes/${encodeURIComponent(noteId)}`, {
    method: 'DELETE',
    token,
  });
}

