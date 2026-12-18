import { NextRequest, NextResponse } from 'next/server';
import { getServerSessionUser } from '../../../lib/lms-auth';
import { buildScopedStateForUser, readLmsStore } from '../../../lib/lms-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const user = await getServerSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const store = await readLmsStore();
  const payload = buildScopedStateForUser(store, user);
  return NextResponse.json(payload, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
