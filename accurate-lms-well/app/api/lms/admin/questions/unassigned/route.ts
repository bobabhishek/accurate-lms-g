import { NextRequest } from 'next/server';
import {
  buildQaAssertionContext,
  forwardToPythonApi,
  requireAuthenticatedSession,
} from '../../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const session = await requireAuthenticatedSession(req, { allowedRoles: ['admin'] });
  if ('response' in session) return session.response;

  const limit = req.nextUrl.searchParams.get('limit') || '20';
  const offset = req.nextUrl.searchParams.get('offset') || '0';
  const { token } = await buildQaAssertionContext(session.user, {});
  const qs = new URLSearchParams({ limit, offset }).toString();

  return forwardToPythonApi(`/api/v1/admin/questions/unassigned?${qs}`, {
    method: 'GET',
    token,
  });
}
