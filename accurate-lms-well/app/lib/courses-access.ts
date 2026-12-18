import type { CourseDetail, Lesson } from './data';
import { COURSES_ACCESS_CONFIG, previewVideoIds } from './courses-access-config';
import { lookupCourseUserEmail, readCoursesAccessStore } from './courses-access-store';

export type CoursesUser = { userId: string; role: 'learner' | 'manager'; isAdmin: boolean };

export async function canAccess(user: CoursesUser, course: CourseDetail, video: Lesson): Promise<boolean> {
  // Future extension: add an approved email allowlist here, using a verified server-side identity.
  if (user.isAdmin || previewVideoIds(course).includes(video.no)) return true;
  const store = await readCoursesAccessStore();
  const email = await lookupCourseUserEmail(user.userId);
  const now = Date.now();
  const whitelisted = Boolean(email && store.whitelist.some((entry) => entry.email === email.trim().toLowerCase() &&
    (entry.courseIds.includes(COURSES_ACCESS_CONFIG.allCoursesWhitelistValue) || entry.courseIds.includes(course.id)) &&
    (!entry.expiresAt || new Date(entry.expiresAt).getTime() > now)));
  return whitelisted || store.purchases.some((item) => item.userId === user.userId && item.status === COURSES_ACCESS_CONFIG.accessStatuses.purchase && item.courseIds.includes(course.id)) ||
    store.exemptions.some((item) => item.userId === user.userId && item.courseId === course.id && item.status === COURSES_ACCESS_CONFIG.accessStatuses.exemptionApproved);
}
