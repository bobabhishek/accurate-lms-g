import { NextRequest, NextResponse } from 'next/server';
import { catalogCourses } from '../../../lib/data';
import { COURSES_ACCESS_CONFIG } from '../../../lib/courses-access-config';
import { getCoursesSession, mutateCoursesAccessStore, readCoursesAccessStore } from '../../../lib/courses-access-store';

export const dynamic = 'force-dynamic';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validCourses(value: unknown): string[] | null {
  if (value === COURSES_ACCESS_CONFIG.allCoursesWhitelistValue) return [COURSES_ACCESS_CONFIG.allCoursesWhitelistValue];
  if (!Array.isArray(value) || value.length === 0 || value.some((id) => typeof id !== 'string' || !catalogCourses.some((course) => course.id === id))) return null;
  return [...new Set(value as string[])];
}

function admin(req: NextRequest) {
  const session = getCoursesSession(req);
  if (!session) return { session: null, response: NextResponse.json({ error: 'Sign in required.' }, { status: 401 }) };
  if (!COURSES_ACCESS_CONFIG.whitelistManagerRoles.includes(session.accessRole as (typeof COURSES_ACCESS_CONFIG.whitelistManagerRoles)[number])) return { session: null, response: NextResponse.json({ error: 'Whitelist management access required.' }, { status: 403 }) };
  return { session, response: null };
}

export async function GET(req: NextRequest) {
  const { response } = admin(req); if (response) return response;
  const store = await readCoursesAccessStore();
  return NextResponse.json({ whitelist: store.whitelist }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const { session, response } = admin(req); if (response || !session) return response;
  let payload: Record<string, unknown>;
  try { payload = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 }); }
  const courseIds = validCourses(payload.courseIds);
  let expiresAt: string | undefined;
  if (typeof payload.expiresAt === 'string' && payload.expiresAt) {
    const parsedExpiry = new Date(payload.expiresAt);
    if (!Number.isNaN(parsedExpiry.getTime())) expiresAt = parsedExpiry.toISOString();
  }
  if (!courseIds) return NextResponse.json({ error: 'Choose one or more valid courses.' }, { status: 400 });
  if (payload.expiresAt && !expiresAt) return NextResponse.json({ error: 'Expiry date is invalid.' }, { status: 400 });
  const single = typeof payload.email === 'string' ? [payload.email] : null;
  const bulkText = typeof payload.bulkText === 'string' ? payload.bulkText : null;
  if (!single && bulkText === null) return NextResponse.json({ error: 'Provide an email or bulk text.' }, { status: 400 });
  const candidates = (single ?? bulkText!.split(/[\s,;]+/)).map((email) => email.trim().replace(/^['"]|['"]$/g, '').toLowerCase()).filter(Boolean);
  const unique = [...new Set(candidates)];
  const invalid = unique.filter((email) => !emailPattern.test(email));
  if (unique.length > COURSES_ACCESS_CONFIG.maxWhitelistEmailsPerBulkUpload) return NextResponse.json({ error: `Upload limit is ${COURSES_ACCESS_CONFIG.maxWhitelistEmailsPerBulkUpload} email addresses.` }, { status: 400 });
  const valid = unique.filter((email) => emailPattern.test(email));
  const summary = await mutateCoursesAccessStore((store) => {
    const added: string[] = [], alreadyExisted: string[] = [];
    for (const email of valid) {
      const existing = store.whitelist.find((item) => item.email === email);
      if (existing) {
        alreadyExisted.push(email);
        existing.courseIds = existing.courseIds.includes(COURSES_ACCESS_CONFIG.allCoursesWhitelistValue) || courseIds.includes(COURSES_ACCESS_CONFIG.allCoursesWhitelistValue)
          ? [COURSES_ACCESS_CONFIG.allCoursesWhitelistValue] : [...new Set([...existing.courseIds, ...courseIds])];
        if (expiresAt) existing.expiresAt = expiresAt;
      } else {
        store.whitelist.push({ email, courseIds, ...(expiresAt ? { expiresAt } : {}), addedBy: session.userId, createdAt: new Date().toISOString() });
        added.push(email);
      }
    }
    return { added, alreadyExisted, invalid };
  });
  return NextResponse.json({ summary }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const { response } = admin(req); if (response) return response;
  const email = (req.nextUrl.searchParams.get('email') ?? '').trim().toLowerCase();
  if (!emailPattern.test(email)) return NextResponse.json({ error: 'Provide a valid email.' }, { status: 400 });
  const removed = await mutateCoursesAccessStore((store) => { const before = store.whitelist.length; store.whitelist = store.whitelist.filter((item) => item.email !== email); return before !== store.whitelist.length; });
  return NextResponse.json({ removed });
}
