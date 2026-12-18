import { NextRequest, NextResponse } from 'next/server';
import { COURSES_ACCESS_CONFIG, getPurchasePlan } from '../../../lib/courses-access-config';
import { getCoursesSession, makeCourseRecordId, mutateCoursesAccessStore, readCoursesAccessStore } from '../../../lib/courses-access-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getCoursesSession(req);
  if (!session) return NextResponse.json({ error: 'Sign in to view purchases.' }, { status: 401 });
  const store = await readCoursesAccessStore();
  return NextResponse.json({ purchases: store.purchases.filter((item) => item.userId === session.userId) }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const session = getCoursesSession(req);
  if (!session) return NextResponse.json({ error: 'Sign in before purchasing.' }, { status: 401 });
  let payload: unknown;
  try { payload = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 }); }
  const planId = payload && typeof payload === 'object' && 'planId' in payload && typeof payload.planId === 'string' ? payload.planId : '';
  const plan = getPurchasePlan(planId);
  if (!plan) return NextResponse.json({ error: 'Choose a valid course or bundle.' }, { status: 400 });
  const purchase = await mutateCoursesAccessStore((store) => {
    const prior = store.purchases.find((item) => item.userId === session.userId && item.planId === planId && item.status === COURSES_ACCESS_CONFIG.purchaseStatus);
    if (prior) return prior;
    const record = { id: makeCourseRecordId('purchase'), userId: session.userId, planId, courseIds: plan.courseIds, amount: plan.amount, currency: COURSES_ACCESS_CONFIG.currency, status: COURSES_ACCESS_CONFIG.purchaseStatus, createdAt: new Date().toISOString() };
    store.purchases.push(record);
    return record;
  });
  return NextResponse.json({ purchase }, { status: 201 });
}
