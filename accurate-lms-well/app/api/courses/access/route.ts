import { NextRequest, NextResponse } from 'next/server';
import { getCourse, catalogCourses } from '../../../lib/data';
import { previewVideoIds } from '../../../lib/courses-access-config';
import { canAccess } from '../../../lib/courses-access';
import { getCoursesSession, readCoursesAccessStore } from '../../../lib/courses-access-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getCoursesSession(req);
  if (!session) return NextResponse.json({ error: 'Sign in to check course access.' }, { status: 401 });
  const courseId = req.nextUrl.searchParams.get('courseId') ?? '';
  const course = getCourse(courseId) ?? catalogCourses.find((item) => item.id === courseId);
  if (!course) return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
  const store = await readCoursesAccessStore();
  const purchases = store.purchases.filter((item) => item.userId === session.userId && item.status === 'completed');
  const exemptions = store.exemptions.filter((item) => item.userId === session.userId && item.courseId === courseId);
  const preview = previewVideoIds(course);
  const videoAccess = Object.fromEntries(await Promise.all(course.lessons.filter((lesson) => lesson.videoUrl).map(async (lesson) => [lesson.no, await canAccess(session, course, lesson)] as const)));
  const unlocked = session.isAdmin || purchases.some((item) => item.courseIds.includes(courseId)) || exemptions.some((item) => item.status === 'approved');
  return NextResponse.json({ courseId, unlocked, isAdmin: session.isAdmin, previewVideoIds: preview,
    videoAccess,
    exemption: exemptions.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
