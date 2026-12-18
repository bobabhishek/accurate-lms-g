import type { CourseDetail, Lesson } from './data';
import { previewVideoIds } from './courses-access-config';
import { readCoursesAccessStore } from './courses-access-store';

export type CoursesUser = { userId: string; role: 'learner' | 'manager'; isAdmin: boolean };

export async function canAccess(user: CoursesUser, course: CourseDetail, video: Lesson): Promise<boolean> {
  // Future extension: add an approved email allowlist here, using a verified server-side identity.
  if (user.isAdmin || previewVideoIds(course).includes(video.no)) return true;
  const store = await readCoursesAccessStore();
  return store.purchases.some((item) => item.userId === user.userId && item.status === 'completed' && item.courseIds.includes(course.id)) ||
    store.exemptions.some((item) => item.userId === user.userId && item.courseId === course.id && item.status === 'approved');
}
