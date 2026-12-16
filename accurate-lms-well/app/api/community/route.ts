import { NextRequest, NextResponse } from 'next/server';
import { getServerCommunityUser } from '../../lib/community-auth';
import { readServerStore } from '../../lib/community-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const user = getServerCommunityUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in to view the community.' }, { status: 401 });
  }

  const store = await readServerStore();
  return NextResponse.json(store, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
