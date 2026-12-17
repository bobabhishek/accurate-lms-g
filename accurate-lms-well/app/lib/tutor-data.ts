'use client';

import {
  courses,
  catalogCourses,
  students as fallbackStudents,
  type CourseDetail,
  type CourseRatingSummary,
  type Student,
} from './data';
import type { TutorStudentNote } from './lms-types';
import { getLiveCourseQualitySummary, type LiveCourseQualitySummary } from './talent-scoring';

export type { TutorStudentNote };

export function getAssignedCourseIds(assignedCourseIds?: string[]): string[] {
  if (!assignedCourseIds || assignedCourseIds.length === 0) return [];
  return assignedCourseIds;
}

export function getTutorCourses(assignedCourseIds?: string[]): {
  activeCourses: CourseDetail[];
  catalog: CourseDetail[];
} {
  const allowed = new Set(getAssignedCourseIds(assignedCourseIds));
  return {
    activeCourses: courses.filter((c) => allowed.has(c.id)),
    catalog: catalogCourses.filter((c) => allowed.has(c.id)),
  };
}

export function getTutorStudents(
  assignedCourseIds?: string[],
  sourceStudents: Student[] = fallbackStudents,
): Student[] {
  const allowed = new Set(getAssignedCourseIds(assignedCourseIds));
  if (allowed.size === 0) return [];
  return sourceStudents.filter((student) =>
    student.enrolledCourses.some((courseId) => allowed.has(courseId)),
  );
}

export function isStudentFallingBehind(student: Student, courseId?: string): boolean {
  const progress = courseId
    ? student.progress[courseId] ?? 0
    : Math.max(...Object.values(student.progress), 0);
  return (
    student.projectedCertWindow === 'at_risk' ||
    (student.status === 'idle' && progress < 70) ||
    student.consistencyScore < 65
  );
}

export function getStudentCourseProgress(student: Student, courseId: string): number {
  return student.progress[courseId] ?? 0;
}

export function getStudentCourseScore(student: Student, courseId: string): number {
  return student.scores[courseId] ?? 0;
}

export function getTutorCourseQuality(
  course: CourseDetail | undefined,
  cohortStudents: Student[],
  sharedRatingSummary?: CourseRatingSummary,
): LiveCourseQualitySummary | null {
  if (!course) return null;
  return getLiveCourseQualitySummary(course, cohortStudents, sharedRatingSummary);
}
