import { NextRequest, NextResponse } from 'next/server';
import { getCoursesSession, mutateCoursesAccessStore } from '../../../lib/courses-access-store';

export async function POST(req: NextRequest) {
  const session = getCoursesSession(req);
  if (!session) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  let payload: unknown;
  try { payload = await req.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  const email = payload && typeof payload === 'object' && 'email' in payload && typeof payload.email === 'string'
    ? payload.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Invalid user email.' }, { status: 400 });
  await mutateCoursesAccessStore((store) => {
    const existing = store.users.find((item) => item.userId === session.userId);
    if (existing) existing.email = email;
    else store.users.push({ userId: session.userId, email });
  });
  return NextResponse.json({ ok: true });
}
