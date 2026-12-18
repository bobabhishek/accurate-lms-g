import { NextRequest } from 'next/server';
import {
  buildQaAssertionContext,
  forwardToPythonApi,
  requireAuthenticatedSession,
} from '../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const session = await requireAuthenticatedSession(req, { allowedRoles: ['tutor'] });
  if ('response' in session) return session.response;

  const params = new URLSearchParams();
  for (const key of [
    'course_id',
    'batch_id',
    'source',
    'context',
    'lesson_id',
    'video_language',
    'status',
    'moderation_status',
    'routing_status',
    'date_from',
    'date_to',
    'search',
    'sort_by',
    'limit',
    'offset',
  ]) {
    const val = req.nextUrl.searchParams.get(key);
    if (val !== null && val !== '') params.set(key, val);
  }

  const { token } = await buildQaAssertionContext(session.user, {});
  const qs = params.toString();
  return forwardToPythonApi(`/api/v1/tutor/questions${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    token,
  });
}
