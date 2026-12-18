import { NextRequest, NextResponse } from 'next/server';
import {
  QA_PRIVATE_HEADERS,
  forwardToPythonApi,
  requireAuthenticatedSession,
  signInternalAssertion,
  validateCourseBatchAccess,
} from '../../../../../../../lib/internal-python-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: { courseId: string; batchId: string } },
) {
  const session = await requireAuthenticatedSession(req, {
    allowedRoles: ['learner', 'tutor', 'admin'],
  });
  if ('response' in session) return session.response;

  const { courseId, batchId } = context.params;
  const access = await validateCourseBatchAccess(session.user, courseId, batchId);
  if (!access.ok) {
    return NextResponse.json(
      { error: access.error },
      { status: access.status, headers: QA_PRIVATE_HEADERS },
    );
  }

  const params = new URLSearchParams();
  for (const key of ['status', 'search', 'limit', 'offset']) {
    const val = req.nextUrl.searchParams.get(key);
    if (val !== null && val !== '') params.set(key, val);
  }

  const token = signInternalAssertion(session.user, {
    courseId,
    batchId,
    courseAssignedTutorIds: access.courseAssignedTutorIds,
    eligibleBatchIds: access.eligibleBatchIds,
    batchEntitled: access.batchEntitled,
  });

  const qs = params.toString();
  return forwardToPythonApi(
    `/api/v1/courses/${encodeURIComponent(courseId)}/batches/${encodeURIComponent(batchId)}/questions${qs ? `?${qs}` : ''}`,
    { method: 'GET', token },
  );
}

export async function POST(
  req: NextRequest,
  context: { params: { courseId: string; batchId: string } },
) {
  const session = await requireAuthenticatedSession(req, {
    requireSameOrigin: true,
    allowedRoles: ['learner'],
  });
  if ('response' in session) return session.response;

  const { courseId, batchId } = context.params;
  const access = await validateCourseBatchAccess(session.user, courseId, batchId);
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

  const token = signInternalAssertion(session.user, {
    courseId,
    batchId,
    courseAssignedTutorIds: access.courseAssignedTutorIds,
    eligibleBatchIds: access.eligibleBatchIds,
    batchEntitled: access.batchEntitled,
  });

  return forwardToPythonApi(
    `/api/v1/courses/${encodeURIComponent(courseId)}/batches/${encodeURIComponent(batchId)}/questions`,
    { method: 'POST', token, body },
  );
}
