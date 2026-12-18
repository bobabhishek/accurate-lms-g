import { NextRequest, NextResponse } from 'next/server';
import { catalogCourses } from '../../../lib/data';
import { getCoursesSession, makeCourseRecordId, mutateCoursesAccessStore, readCoursesAccessStore } from '../../../lib/courses-access-store';

export const dynamic = 'force-dynamic';
const clean = (value: unknown, max: number) => typeof value === 'string' ? value.replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max) : '';

export async function GET(req: NextRequest) {
  const session = getCoursesSession(req);
  if (!session) return NextResponse.json({ error: 'Sign in to view requests.' }, { status: 401 });
  const store = await readCoursesAccessStore();
  const items = store.exemptions.filter((item) => session.isAdmin || item.userId === session.userId);
  return NextResponse.json({ exemptions: items }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const session = getCoursesSession(req);
  if (!session) return NextResponse.json({ error: 'Sign in to request an exemption.' }, { status: 401 });
  let payload: unknown;
  try { payload = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 }); }
  const data = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
  const courseId = clean(data.courseId, 100), name = clean(data.name, 100), reason = clean(data.reason, 2000), organization = clean(data.organization, 160);
  if (!catalogCourses.some((course) => course.id === courseId) || !name || reason.length < 10) return NextResponse.json({ error: 'Provide a valid course, name, and reason of at least 10 characters.' }, { status: 400 });
  const request = await mutateCoursesAccessStore((store) => {
    const pending = store.exemptions.find((item) => item.userId === session.userId && item.courseId === courseId && item.status === 'pending');
    if (pending) return pending;
    const now = new Date().toISOString();
    const item = { id: makeCourseRecordId('exemption'), userId: session.userId, courseId, name, reason, ...(organization ? { organization } : {}), status: 'pending' as const, createdAt: now, updatedAt: now };
    store.exemptions.push(item);
    return item;
  });
  return NextResponse.json({ request }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = getCoursesSession(req);
  if (!session?.isAdmin) return NextResponse.json({ error: 'Admin access required.' }, { status: session ? 403 : 401 });
  let payload: unknown;
  try { payload = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 }); }
  const data = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
  if (typeof data.id !== 'string' || (data.status !== 'approved' && data.status !== 'rejected')) return NextResponse.json({ error: 'Provide a request and valid decision.' }, { status: 400 });
  try {
    const request = await mutateCoursesAccessStore((store) => {
      const item = store.exemptions.find((row) => row.id === data.id);
      if (!item) throw Object.assign(new Error('Request not found.'), { status: 404 });
      item.status = data.status as 'approved' | 'rejected'; item.updatedAt = new Date().toISOString(); return item;
    });
    return NextResponse.json({ request });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not update request.' }, { status: (error as { status?: number }).status ?? 500 });
  }
}
