'use client';

import { createContext, useCallback, useContext, useMemo } from 'react';
import {
  initialAuditLogs,
  students as initialStudents,
  type AdminPolicySettings,
  type AuditLogEntry,
  type CertificateStatus,
  type CourseRatingSummary,
  type Student,
} from './data';
import { useLmsStore } from './lms-store';
import type { TutorProfile, TutorStudentNote } from './lms-types';

export type EnrollStudentInput = {
  name: string;
  email: string;
  role: string;
  batchId: string;
};

type ManagerStoreValue = {
  students: Student[];
  tutors: TutorProfile[];
  tutorNotes: TutorStudentNote[];
  policies: AdminPolicySettings;
  auditLogs: AuditLogEntry[];
  courseRatings: Record<string, CourseRatingSummary>;
  chapterRatings: Record<string, Record<number, CourseRatingSummary>>;
  hasCustomChanges: boolean;
  enrollStudent: (input: EnrollStudentInput) => Promise<Student | null>;
  assignTutorCourse: (
    tutorId: string,
    courseId: string,
  ) => Promise<{ ok: boolean; error?: string; routingSync?: { synced: boolean; updatedQuestions?: number; error?: string } }>;
  unassignTutorCourse: (
    tutorId: string,
    courseId: string,
  ) => Promise<{ ok: boolean; error?: string; routingSync?: { synced: boolean; updatedQuestions?: number; error?: string } }>;
  updateCertificateStatus: (
    studentId: string,
    status: CertificateStatus,
  ) => Promise<{ ok: boolean; error?: string }>;
  verifyPractical: (studentId: string) => Promise<{ ok: boolean; error?: string }>;
  resetStudentQuizAttempt: (studentId: string) => Promise<{ ok: boolean; error?: string }>;
  updatePolicies: (next: AdminPolicySettings) => Promise<{ ok: boolean; error?: string }>;
  recordExport: (reportLabel: string, rowCount: number) => void;
  resetDemoData: () => Promise<{ ok: boolean; error?: string }>;
};

const ManagerStoreContext = createContext<ManagerStoreValue | null>(null);

export function ManagerProvider({ children }: { children: React.ReactNode }) {
  const {
    students,
    tutors,
    tutorNotes,
    policies,
    auditLogs,
    courseRatings,
    chapterRatings,
    postAdminAction,
  } = useLmsStore();

  const hasCustomChanges = useMemo(() => {
    return (
      auditLogs.length !== initialAuditLogs.length ||
      students.length !== initialStudents.length
    );
  }, [auditLogs.length, students.length]);

  const enrollStudent = useCallback(
    async (input: EnrollStudentInput): Promise<Student | null> => {
      const res = await postAdminAction({
        action: 'enroll_student',
        name: input.name,
        email: input.email,
        role: input.role,
        batchId: input.batchId,
      });
      if (!res.ok) return null;
      return {
        id: `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: input.name.trim(),
        email: input.email.trim(),
        role: input.role.trim(),
        avatar: input.name.trim().slice(0, 2).toUpperCase(),
        batchId: input.batchId,
        enrolledAt: new Date().toISOString().slice(0, 10),
        timeSpentMinutes: 0,
        enrolledCourses: ['gdt-fundamentals'],
        progress: { 'gdt-fundamentals': 0 },
        scores: { 'gdt-fundamentals': 0 },
        completedLessons: { 'gdt-fundamentals': [] },
        chapterScores: {},
        quizAttempts: 0,
        practicalStatus: 'pending',
        certificateStatus: 'in_progress',
        lastActive: 'Just enrolled',
        status: 'active',
        leaderboardPoints: 0,
        completionDays: null,
        loginDaysLast14: 1,
        weeklySessions: 1,
        consistencyScore: 50,
        firstAttemptPassRate: 0,
        projectedCertWindow: '3-4_weeks',
        activity: [],
      };
    },
    [postAdminAction],
  );

  const assignTutorCourse = useCallback(
    (tutorId: string, courseId: string) =>
      postAdminAction({ action: 'assign_tutor_course', tutorId, courseId }),
    [postAdminAction],
  );

  const unassignTutorCourse = useCallback(
    (tutorId: string, courseId: string) =>
      postAdminAction({ action: 'unassign_tutor_course', tutorId, courseId }),
    [postAdminAction],
  );

  const updateCertificateStatus = useCallback(
    (studentId: string, status: CertificateStatus) =>
      postAdminAction({ action: 'update_certificate_status', studentId, status }),
    [postAdminAction],
  );

  const verifyPractical = useCallback(
    (studentId: string) => postAdminAction({ action: 'verify_practical', studentId }),
    [postAdminAction],
  );

  const resetStudentQuizAttempt = useCallback(
    (studentId: string) => postAdminAction({ action: 'reset_quiz_attempt', studentId }),
    [postAdminAction],
  );

  const updatePolicies = useCallback(
    (next: AdminPolicySettings) =>
      postAdminAction({ action: 'update_policies', policies: next }),
    [postAdminAction],
  );

  const recordExport = useCallback(
    (reportLabel: string, rowCount: number) => {
      void postAdminAction({ action: 'record_export', reportLabel, rowCount });
    },
    [postAdminAction],
  );

  const resetDemoData = useCallback(
    () => postAdminAction({ action: 'reset_demo_data', confirm: true }),
    [postAdminAction],
  );

  const value = useMemo<ManagerStoreValue>(
    () => ({
      students,
      tutors,
      tutorNotes,
      policies,
      auditLogs,
      courseRatings,
      chapterRatings,
      hasCustomChanges,
      enrollStudent,
      assignTutorCourse,
      unassignTutorCourse,
      updateCertificateStatus,
      verifyPractical,
      resetStudentQuizAttempt,
      updatePolicies,
      recordExport,
      resetDemoData,
    }),
    [
      students,
      tutors,
      tutorNotes,
      policies,
      auditLogs,
      courseRatings,
      chapterRatings,
      hasCustomChanges,
      enrollStudent,
      assignTutorCourse,
      unassignTutorCourse,
      updateCertificateStatus,
      verifyPractical,
      resetStudentQuizAttempt,
      updatePolicies,
      recordExport,
      resetDemoData,
    ],
  );

  return <ManagerStoreContext.Provider value={value}>{children}</ManagerStoreContext.Provider>;
}

export function useManagerStore(): ManagerStoreValue {
  const ctx = useContext(ManagerStoreContext);
  if (!ctx) {
    throw new Error('useManagerStore must be used inside ManagerProvider');
  }
  return ctx;
}
