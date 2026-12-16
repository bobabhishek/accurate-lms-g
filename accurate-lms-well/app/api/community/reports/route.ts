import { NextRequest, NextResponse } from 'next/server';
import type { CommunityTargetType } from '../../../lib/community';
import { getServerCommunityUser } from '../../../lib/community-auth';
import {
  cleanCommunityText,
  makeCommunityId,
  mutateServerStore,
  registerAuthorInStore,
} from '../../../lib/community-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const user = getServerCommunityUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in to report content.' }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const targetType: CommunityTargetType | null =
    payload.targetType === 'post' || payload.targetType === 'comment' ? payload.targetType : null;
  const targetId = typeof payload.targetId === 'string' ? payload.targetId.trim() : '';
  const reason = cleanCommunityText(typeof payload.reason === 'string' ? payload.reason : '', 500);

  if (!targetType || !targetId || !reason) {
    return NextResponse.json({ error: 'Provide a reason for the report.' }, { status: 400 });
  }

  try {
    const store = await mutateServerStore((current) => {
      registerAuthorInStore(current, user);
      const duplicate = current.reports.some(
        (report) =>
          report.targetType === targetType &&
          report.targetId === targetId &&
          report.reporterId === user.id,
      );
      if (duplicate) {
        throw Object.assign(new Error('You have already reported this content.'), { status: 409 });
      }
      current.reports.push({
        id: makeCommunityId('report'),
        targetType,
        targetId,
        reason,
        reporterId: user.id,
        status: 'open',
        createdAt: new Date().toISOString(),
      });
      return { store: current, result: current };
    });

    return NextResponse.json(store, { status: 201 });
  } catch (err) {
    const status = (err as { status?: number })?.status ?? 500;
    const message = err instanceof Error ? err.message : 'Unable to submit report.';
    return NextResponse.json({ error: message }, { status });
  }
}
