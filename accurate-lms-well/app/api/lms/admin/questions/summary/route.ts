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

  const { token } = await buildQaAssertionContext(session.user, {});
  return forwardToPythonApi('/api/v1/admin/questions/summary', {
    method: 'GET',
    token,
  });
}
