import { NextRequest, NextResponse } from 'next/server';
import {
  catalogCourses,
  type AdminPolicySettings,
  type AuditLogCategory,
  type AuditLogEntry,
  type CertificateStatus,
  type Student,
} from '../../../lib/data';
import { DEMO_PASSWORD, type StoredAccount } from '../../../lib/lms-accounts';
import type { ScopedLmsStateResponse } from '../../../lib/lms-types';
import { getServerSessionUser } from '../../../lib/lms-auth';
import { buildQaAssertionContext, forwardToPythonApi } from '../../../lib/internal-python-api';
import {
  buildScopedStateForUser,
  cleanText,
  createEmptyLearnerProgress,
  createSeedLmsStore,
  formatCurrentIstTimestamp,
  formatTodayIso,
  mutateLmsStore,
  syncStudentDerivedMetrics,
} from '../../../lib/lms-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type AdminActionBody =
  | {
      action: 'enroll_student';
      name: string;
      email: string;
      role: string;
      batchId: string;
      courseId?: string;
    }
  | {
      action: 'enroll_existing_student';
      studentId: string;
      courseId: string;
    }
  | {
      action: 'assign_tutor_course';
      tutorId: string;
      courseId: string;
    }
  | {
      action: 'unassign_tutor_course';
      tutorId: string;
      courseId: string;
    }
  | {
      action: 'verify_practical';
      studentId: string;
    }
  | {
      action: 'update_certificate_status';
      studentId: string;
      status: CertificateStatus;
    }
  | {
      action: 'reset_quiz_attempt';
      studentId: string;
    }
  | {
      action: 'update_policies';
      policies: AdminPolicySettings;
    }
  | {
      action: 'record_export';
      reportLabel: string;
      rowCount: number;
    }
  | {
      action: 'reset_demo_data';
      confirm: boolean;
    }
  | {
      action: 'set_batch_qa_access';
      studentId: string;
      revoked: boolean;
      batchId?: string;
    };

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function nextCertificateNumber(existing: Student[]): string {
  const numbers = existing
    .map((s) => s.certificateId?.match(/ACQE-GDT-2026-(\d+)/)?.[1])
    .filter((v): v is string => Boolean(v))
    .map((v) => Number.parseInt(v, 10));
  const maxNum = numbers.length > 0 ? Math.max(...numbers) : 106;
  return `ACQE-GDT-2026-${String(maxNum + 1).padStart(4, '0')}`;
}

function appendAudit(
  logs: AuditLogEntry[],
  actor: string,
  entry: {
    code: string;
    category: AuditLogCategory;
    target: string;
    details: string;
    outcome: AuditLogEntry['outcome'];
  },
): AuditLogEntry[] {
  return [
    {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: formatCurrentIstTimestamp(),
      actor,
      ...entry,
    },
    ...logs,
  ];
}

export async function POST(req: NextRequest) {
  const user = await getServerSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (user.role !== 'admin') {
    return NextResponse.json(
      { error: 'Administrator privileges required.' },
      { status: 403 },
    );
  }

  let body: AdminActionBody;
  try {
    body = (await req.json()) as AdminActionBody;
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  type AdminMutationResult =
    | { status: number; error: string }
    | { status: number; state: ScopedLmsStateResponse; createdStudent?: Student };

  const outcome = await mutateLmsStore<AdminMutationResult>((store) => {
    if (body.action === 'enroll_student') {
      const name = cleanText(body.name, 80);
      const email = cleanText(body.email, 120).toLowerCase();
      const roleTitle = cleanText(body.role, 80) || 'Learner';
      const batchId = cleanText(body.batchId, 40) || 'BATCH-2026-Q4';
      const courseId = cleanText(body.courseId, 60) || 'gdt-fundamentals';

      if (!name || !email) {
        return { store, result: { status: 400, error: 'Name and email are required.' } };
      }

      const slugBase = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const id = `${slugBase || 'learner'}-${Date.now().toString().slice(-4)}`;
      const avatar = makeInitials(name);

      const createdStudent: Student = {
        id,
        name,
        email,
        role: roleTitle,
        avatar,
        batchId,
        enrolledAt: formatTodayIso(),
        timeSpentMinutes: 0,
        enrolledCourses: [courseId],
        progress: { [courseId]: 0 },
        scores: { [courseId]: 0 },
        completedLessons: { [courseId]: [] },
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
        activity: [
          {
            label: `Enrolled in GD&T Fundamentals (Unit 1) · ${batchId}`,
            time: 'Just now',
            icon: 'enroll',
          },
        ],
      };

      const createdAccount: StoredAccount = {
        id,
        name,
        email,
        username: email.split('@')[0],
        role: 'learner',
        title: roleTitle,
        avatar,
        studentId: id,
        enrolledCourseIds: [courseId],
        password: DEMO_PASSWORD,
      };

      const nextLogs = appendAudit(store.auditLogs, user.name, {
        code: 'LEARNER_ENROLLED',
        category: 'enrollments',
        target: `${createdStudent.name} · ${createdStudent.batchId}`,
        details: `Enrolled student in ${createdStudent.batchId} for ${courseId}.`,
        outcome: 'verified',
      });

      const nextStore = {
        ...store,
        students: [createdStudent, ...store.students],
        registeredUsers: [createdAccount, ...store.registeredUsers],
        auditLogs: nextLogs,
      };
      return {
        store: nextStore,
        result: { status: 201, state: buildScopedStateForUser(nextStore, user), createdStudent },
      };
    }

    if (body.action === 'enroll_existing_student') {
      const studentId = cleanText(body.studentId, 80);
      const courseId = cleanText(body.courseId, 60);
      if (!catalogCourses.some((c) => c.id === courseId)) {
        return { store, result: { status: 400, error: 'Invalid course ID.' } };
      }
      const target = store.students.find((s) => s.id === studentId);
      if (!target) {
        return { store, result: { status: 404, error: 'Student not found.' } };
      }
      const nextCourses = target.enrolledCourses.includes(courseId)
        ? target.enrolledCourses
        : [...target.enrolledCourses, courseId];
      const nextStudents = store.students.map((s) =>
        s.id !== studentId
          ? s
          : {
              ...s,
              enrolledCourses: nextCourses,
              progress: { ...s.progress, [courseId]: s.progress[courseId] ?? 0 },
              scores: { ...s.scores, [courseId]: s.scores[courseId] ?? 0 },
              completedLessons: {
                ...s.completedLessons,
                [courseId]: s.completedLessons[courseId] ?? [],
              },
            },
      );
      const nextLogs = appendAudit(store.auditLogs, user.name, {
        code: 'COURSE_ENROLLED',
        category: 'enrollments',
        target: `${target.name} · ${courseId}`,
        details: `Enrolled ${target.name} in ${courseId}.`,
        outcome: 'verified',
      });
      const nextStore = { ...store, students: nextStudents, auditLogs: nextLogs };
      return { store: nextStore, result: { status: 200, state: buildScopedStateForUser(nextStore, user) } };
    }

    if (body.action === 'assign_tutor_course' || body.action === 'unassign_tutor_course') {
      const tutorId = cleanText(body.tutorId, 80);
      const courseId = cleanText(body.courseId, 60);
      if (!catalogCourses.some((c) => c.id === courseId)) {
        return { store, result: { status: 400, error: 'Invalid course ID.' } };
      }
      const tutor = store.tutors.find((t) => t.id === tutorId);
      if (!tutor) {
        return { store, result: { status: 404, error: 'Tutor not found.' } };
      }

      const nextAssigned =
        body.action === 'assign_tutor_course'
          ? tutor.assignedCourseIds.includes(courseId)
            ? tutor.assignedCourseIds
            : [...tutor.assignedCourseIds, courseId]
          : tutor.assignedCourseIds.filter((id) => id !== courseId);

      const nextTutors = store.tutors.map((t) =>
        t.id === tutorId ? { ...t, assignedCourseIds: nextAssigned } : t,
      );
      const nextLogs = appendAudit(store.auditLogs, user.name, {
        code:
          body.action === 'assign_tutor_course'
            ? 'TUTOR_COURSE_ASSIGNED'
            : 'TUTOR_COURSE_UNASSIGNED',
        category: 'enrollments',
        target: `${tutor.email} · ${courseId}`,
        details:
          body.action === 'assign_tutor_course'
            ? `Assigned course ${courseId} to ${tutor.email}.`
            : `Removed course ${courseId} from ${tutor.email}.`,
        outcome: 'updated',
      });
      const nextStore = { ...store, tutors: nextTutors, auditLogs: nextLogs };
      return { store: nextStore, result: { status: 200, state: buildScopedStateForUser(nextStore, user) } };
    }

    if (body.action === 'verify_practical') {
      const target = store.students.find((s) => s.id === body.studentId);
      if (!target) {
        return { store, result: { status: 404, error: 'Student not found.' } };
      }
      const nextStudents = store.students.map((s) => {
        if (s.id !== body.studentId) return s;
        const updated: Student = {
          ...s,
          practicalStatus: 'verified',
          activity: [
            {
              label: 'Practical drawing evaluation verified by instructor',
              time: 'Just now',
              icon: 'certificate' as const,
            },
            ...s.activity,
          ].slice(0, 20),
        };
        const progRec = store.learnerProgressByUser[s.id] ?? createEmptyLearnerProgress();
        return syncStudentDerivedMetrics(
          updated,
          progRec,
          store.policies.passPercentage,
          store.policies.practicalRequired,
        );
      });
      const nextLogs = appendAudit(store.auditLogs, user.name, {
        code: 'PRACTICAL_VERIFIED',
        category: 'assessments',
        target: `${target.name} · ${target.batchId}`,
        details: 'Verified hands-on GD&T drawing evaluation.',
        outcome: 'verified',
      });
      const nextStore = { ...store, students: nextStudents, auditLogs: nextLogs };
      return { store: nextStore, result: { status: 200, state: buildScopedStateForUser(nextStore, user) } };
    }

    if (body.action === 'update_certificate_status') {
      const target = store.students.find((s) => s.id === body.studentId);
      if (!target) {
        return { store, result: { status: 404, error: 'Student not found.' } };
      }
      const status = body.status;
      if (status === 'issued') {
        const completedCount = target.completedLessons['gdt-fundamentals']?.length ?? 0;
        const avgScore = target.scores['gdt-fundamentals'] ?? 0;
        const practicalOk = !store.policies.practicalRequired || target.practicalStatus === 'verified';
        if (completedCount < 8 || avgScore < store.policies.passPercentage || !practicalOk) {
          return {
            store,
            result: {
              status: 400,
              error: `Student does not yet meet certification requirements (${completedCount}/9 chapters, ${avgScore}% score vs ${store.policies.passPercentage}% pass rule, practical: ${target.practicalStatus}).`,
            },
          };
        }
      }

      const assignedId =
        status === 'issued'
          ? target.certificateId || nextCertificateNumber(store.students)
          : target.certificateId;
      const issuedDate =
        status === 'issued' ? target.certificateIssuedAt || formatTodayIso() : target.certificateIssuedAt;

      const activityMsg =
        status === 'issued'
          ? `Issued Certificate ${assignedId}`
          : status === 'revoked'
          ? `Certificate ${assignedId ?? ''} revoked by administrator`
          : status === 'hold'
          ? 'Certificate issuance placed on administrative hold'
          : 'Certificate status updated to pending approval';

      const nextStudents = store.students.map((s) =>
        s.id !== body.studentId
          ? s
          : {
              ...s,
              certificateStatus: status,
              certificateId: assignedId,
              certificateIssuedAt: issuedDate,
              status: status === 'issued' ? ('completed' as const) : s.status,
              projectedCertWindow:
                status === 'issued' ? ('certified' as const) : s.projectedCertWindow,
              activity: [
                { label: activityMsg, time: 'Just now', icon: 'certificate' as const },
                ...s.activity,
              ].slice(0, 20),
            },
      );

      const codeMap: Record<CertificateStatus, string> = {
        issued: 'CERT_ISSUED',
        revoked: 'CERT_REVOKED',
        hold: 'CERT_ON_HOLD',
        pending_approval: 'CERT_REINSTATED',
        in_progress: 'CERT_IN_PROGRESS',
      };

      const nextLogs = appendAudit(store.auditLogs, user.name, {
        code: codeMap[status],
        category: 'certificates',
        target: `${target.name}${assignedId ? ` · ${assignedId}` : ''}`,
        details: `${activityMsg} (${target.batchId}).`,
        outcome: status === 'revoked' || status === 'hold' ? 'flagged' : 'verified',
      });

      const nextStore = { ...store, students: nextStudents, auditLogs: nextLogs };
      return { store: nextStore, result: { status: 200, state: buildScopedStateForUser(nextStore, user) } };
    }

    if (body.action === 'reset_quiz_attempt') {
      const target = store.students.find((s) => s.id === body.studentId);
      if (!target) {
        return { store, result: { status: 404, error: 'Student not found.' } };
      }
      const prevProg = store.learnerProgressByUser[target.id] ?? createEmptyLearnerProgress();
      const resetGateAttempts = Object.fromEntries(
        Object.entries(prevProg.gateAttempts).map(([gid, rec]) => [
          gid,
          { ...rec, attemptsCount: 0, attemptSeed: rec.attemptSeed + 1 },
        ]),
      );
      const nextProgressByUser = {
        ...store.learnerProgressByUser,
        [target.id]: {
          ...prevProg,
          gateAttempts: resetGateAttempts,
        },
      };
      const nextStudents = store.students.map((s) =>
        s.id !== body.studentId
          ? s
          : {
              ...s,
              quizAttempts: Math.max(0, s.quizAttempts - 1),
              activity: [
                { label: 'Quiz attempt allowance reset by administrator', time: 'Just now', icon: 'quiz' as const },
                ...s.activity,
              ].slice(0, 20),
            },
      );
      const nextLogs = appendAudit(store.auditLogs, user.name, {
        code: 'QUIZ_ATTEMPT_RESET',
        category: 'assessments',
        target: `${target.name} · ${target.batchId}`,
        details: 'Reset quiz attempt allowance to grant an extra retake.',
        outcome: 'updated',
      });
      const nextStore = {
        ...store,
        students: nextStudents,
        learnerProgressByUser: nextProgressByUser,
        auditLogs: nextLogs,
      };
      return { store: nextStore, result: { status: 200, state: buildScopedStateForUser(nextStore, user) } };
    }

    if (body.action === 'update_policies') {
      const p = body.policies;
      const sanitized: AdminPolicySettings = {
        passPercentage: Math.max(50, Math.min(100, Math.round(Number(p.passPercentage) || 80))),
        maxQuizAttempts: Math.max(1, Math.min(10, Math.round(Number(p.maxQuizAttempts) || 2))),
        sequentialUnlock: Boolean(p.sequentialUnlock),
        standardBaseline:
          p.standardBaseline === 'ISO 1101 GPS' ? 'ISO 1101 GPS' : 'ASME Y14.5-2018 (R2024)',
        practicalRequired: Boolean(p.practicalRequired),
      };
      const nextLogs = appendAudit(store.auditLogs, user.name, {
        code: 'POLICY_UPDATED',
        category: 'policies',
        target: `Pass ${sanitized.passPercentage}% · ${sanitized.standardBaseline}`,
        details: `Updated pass score to ${sanitized.passPercentage}%, max attempts to ${sanitized.maxQuizAttempts}, sequential unlock ${sanitized.sequentialUnlock ? 'ON' : 'OFF'}.`,
        outcome: 'updated',
      });
      const nextStore = { ...store, policies: sanitized, auditLogs: nextLogs };
      return { store: nextStore, result: { status: 200, state: buildScopedStateForUser(nextStore, user) } };
    }

    if (body.action === 'record_export') {
      const reportLabel = cleanText(body.reportLabel, 100) || 'LMS Report';
      const rowCount = Math.max(0, Math.round(Number(body.rowCount) || 0));
      const nextLogs = appendAudit(store.auditLogs, user.name, {
        code: 'EXPORT_GENERATED',
        category: 'exports',
        target: `${reportLabel} (${rowCount} rows)`,
        details: `Exported ${reportLabel} CSV snapshot for compliance records.`,
        outcome: 'verified',
      });
      const nextStore = { ...store, auditLogs: nextLogs };
      return { store: nextStore, result: { status: 200, state: buildScopedStateForUser(nextStore, user) } };
    }

    if (body.action === 'set_batch_qa_access') {
      const target = store.students.find((s) => s.id === body.studentId);
      if (!target) {
        return { store, result: { status: 404, error: 'Student not found.' } };
      }
      const nextBatchId = cleanText(body.batchId, 40) || target.batchId;
      const nextEntitlements = {
        ...(store.batchQaEntitlements ?? {}),
        [target.id]: {
          batchId: nextBatchId,
          courseIds: [...target.enrolledCourses],
          revoked: Boolean(body.revoked),
          updatedAt: new Date().toISOString(),
          updatedBy: user.name,
        },
      };
      const nextLogs = appendAudit(store.auditLogs, user.name, {
        code: body.revoked ? 'BATCH_QA_REVOKED' : 'BATCH_QA_GRANTED',
        category: 'enrollments',
        target: `${target.name} · ${nextBatchId}`,
        details: body.revoked
          ? `Revoked private Batch Q&A access for ${target.name} (${nextBatchId}).`
          : `Granted private Batch Q&A access for ${target.name} (${nextBatchId}).`,
        outcome: body.revoked ? 'flagged' : 'verified',
      });
      const nextStore = {
        ...store,
        batchQaEntitlements: nextEntitlements,
        auditLogs: nextLogs,
      };
      return { store: nextStore, result: { status: 200, state: buildScopedStateForUser(nextStore, user) } };
    }

    if (body.action === 'reset_demo_data') {
      if (!body.confirm) {
        return { store, result: { status: 400, error: 'Explicit confirmation is required.' } };
      }
      const fresh = createSeedLmsStore();
      return {
        store: fresh,
        result: { status: 200, state: buildScopedStateForUser(fresh, user) },
      };
    }

    return { store, result: { status: 400, error: 'Unknown admin action.' } };
  });

  if ('error' in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }

  let routingSync: { synced: boolean; updatedQuestions?: number; error?: string } | undefined;

  if (body.action === 'assign_tutor_course' || body.action === 'unassign_tutor_course') {
    try {
      const { token } = await buildQaAssertionContext(user, { courseId: body.courseId });
      const syncRes = await forwardToPythonApi(
        `/api/v1/admin/courses/${encodeURIComponent(body.courseId)}/sync-routing`,
        { method: 'POST', token },
      );
      const syncPayload = (await syncRes.json().catch(() => null)) as
        | { updated_questions?: number; detail?: string; error?: string }
        | null;
      if (syncRes.ok) {
        routingSync = {
          synced: true,
          updatedQuestions:
            typeof syncPayload?.updated_questions === 'number'
              ? syncPayload.updated_questions
              : undefined,
        };
      } else {
        routingSync = {
          synced: false,
          error:
            syncPayload?.detail ||
            syncPayload?.error ||
            `Routing sync returned HTTP ${syncRes.status}.`,
        };
      }
    } catch (err) {
      routingSync = {
        synced: false,
        error: err instanceof Error ? err.message : 'Unable to reach Python backend for routing sync.',
      };
    }
  }

  return NextResponse.json(
    routingSync ? { ...outcome.state, routingSync } : outcome.state,
    {
      status: outcome.status,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}
