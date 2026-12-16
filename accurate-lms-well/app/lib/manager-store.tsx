'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './auth-context';
import {
  defaultPolicySettings,
  initialAuditLogs,
  students as initialStudents,
  type AdminPolicySettings,
  type AuditLogCategory,
  type AuditLogEntry,
  type CertificateStatus,
  type Student,
} from './data';

const STORAGE_KEY = 'acqe_manager_state_v2';
const LEGACY_STORAGE_KEY = 'acqe_manager_state_v1';

export type EnrollStudentInput = {
  name: string;
  email: string;
  role: string;
  batchId: string;
};

type PersistedManagerState = {
  students: Student[];
  policies: AdminPolicySettings;
  auditLogs: AuditLogEntry[];
};

type ManagerStoreValue = {
  students: Student[];
  policies: AdminPolicySettings;
  auditLogs: AuditLogEntry[];
  hasCustomChanges: boolean;
  enrollStudent: (input: EnrollStudentInput) => Student;
  updateCertificateStatus: (studentId: string, status: CertificateStatus) => void;
  verifyPractical: (studentId: string) => void;
  resetStudentQuizAttempt: (studentId: string) => void;
  updatePolicies: (next: AdminPolicySettings) => void;
  recordExport: (reportLabel: string, rowCount: number) => void;
  resetDemoData: () => void;
};

const ManagerStoreContext = createContext<ManagerStoreValue | null>(null);

function formatCurrentIstTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())} IST`;
}

function formatTodayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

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

export function ManagerProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const actorName = user?.name || 'Rajesh Kapoor';

  const [students, setStudents] = useState<Student[]>(initialStudents);
  const [policies, setPolicies] = useState<AdminPolicySettings>(defaultPolicySettings);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(initialAuditLogs);
  const [hasCustomChanges, setHasCustomChanges] = useState(false);

  // Hydrate any persisted session changes after mount to avoid SSR hydration mismatch
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedManagerState>;
      if (Array.isArray(parsed.students) && parsed.students.length > 0) {
        const merged = parsed.students.map((saved) => {
          const base = initialStudents.find((s) => s.id === saved.id);
          return base
            ? { ...base, ...saved }
            : {
                ...saved,
                weeklySessions: saved.weeklySessions ?? 2,
                loginDaysLast14: saved.loginDaysLast14 ?? 4,
                consistencyScore: saved.consistencyScore ?? 50,
                firstAttemptPassRate: saved.firstAttemptPassRate ?? 0,
                completionDays: saved.completionDays ?? null,
                projectedCertWindow: saved.projectedCertWindow ?? ('3-4_weeks' as const),
              };
        });
        setStudents(merged);
      }
      if (parsed.policies) {
        setPolicies({ ...defaultPolicySettings, ...parsed.policies });
      }
      if (Array.isArray(parsed.auditLogs) && parsed.auditLogs.length > 0) {
        setAuditLogs(parsed.auditLogs);
      }
      setHasCustomChanges(true);
    } catch {
      // Ignore malformed storage values
    }
  }, []);

  const persistState = useCallback(
    (nextStudents: Student[], nextPolicies: AdminPolicySettings, nextLogs: AuditLogEntry[]) => {
      setHasCustomChanges(true);
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ students: nextStudents, policies: nextPolicies, auditLogs: nextLogs }),
        );
      } catch {
        // Ignore storage write errors in restricted browsing contexts
      }
    },
    [],
  );

  const appendLog = useCallback(
    (
      logs: AuditLogEntry[],
      entry: {
        code: string;
        category: AuditLogCategory;
        target: string;
        details: string;
        outcome: AuditLogEntry['outcome'];
      },
    ): AuditLogEntry[] => {
      const created: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        timestamp: formatCurrentIstTimestamp(),
        actor: actorName,
        ...entry,
      };
      return [created, ...logs];
    },
    [actorName],
  );

  const enrollStudent = useCallback(
    (input: EnrollStudentInput): Student => {
      const slugBase = input.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const created: Student = {
        id: `${slugBase || 'learner'}-${Date.now().toString().slice(-4)}`,
        name: input.name.trim(),
        email: input.email.trim(),
        role: input.role.trim(),
        avatar: makeInitials(input.name),
        batchId: input.batchId,
        enrolledAt: formatTodayIso(),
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
        activity: [
          {
            label: `Enrolled in GD&T Fundamentals (Unit 1) · ${input.batchId}`,
            time: 'Just now',
            icon: 'enroll',
          },
        ],
      };

      const nextStudents = [created, ...students];
      const nextLogs = appendLog(auditLogs, {
        code: 'LEARNER_ENROLLED',
        category: 'enrollments',
        target: `${created.name} · ${created.batchId}`,
        details: `Enrolled student in ${created.batchId} for AGI-GDT-01.`,
        outcome: 'verified',
      });
      setStudents(nextStudents);
      setAuditLogs(nextLogs);
      persistState(nextStudents, policies, nextLogs);
      return created;
    },
    [students, auditLogs, policies, appendLog, persistState],
  );

  const updateCertificateStatus = useCallback(
    (studentId: string, status: CertificateStatus) => {
      const target = students.find((s) => s.id === studentId);
      if (!target) return;

      const assignedId =
        status === 'issued' ? target.certificateId || nextCertificateNumber(students) : target.certificateId;
      const issuedDate = status === 'issued' ? target.certificateIssuedAt || formatTodayIso() : target.certificateIssuedAt;

      const activityMsg =
        status === 'issued'
          ? `Issued Certificate ${assignedId}`
          : status === 'revoked'
          ? `Certificate ${assignedId ?? ''} revoked by administrator`
          : status === 'hold'
          ? 'Certificate issuance placed on administrative hold'
          : 'Certificate status updated to pending approval';

      const nextStudents = students.map((s) =>
        s.id !== studentId
          ? s
          : {
              ...s,
              certificateStatus: status,
              certificateId: assignedId,
              certificateIssuedAt: issuedDate,
              status: status === 'issued' ? ('completed' as const) : s.status,
              activity: [{ label: activityMsg, time: 'Just now', icon: 'certificate' as const }, ...s.activity],
            },
      );

      const codeMap: Record<CertificateStatus, string> = {
        issued: 'CERT_ISSUED',
        revoked: 'CERT_REVOKED',
        hold: 'CERT_ON_HOLD',
        pending_approval: 'CERT_REINSTATED',
        in_progress: 'CERT_IN_PROGRESS',
      };

      const nextLogs = appendLog(auditLogs, {
        code: codeMap[status],
        category: 'certificates',
        target: `${target.name}${assignedId ? ` · ${assignedId}` : ''}`,
        details: `${activityMsg} (${target.batchId}).`,
        outcome: status === 'revoked' || status === 'hold' ? 'flagged' : 'verified',
      });

      setStudents(nextStudents);
      setAuditLogs(nextLogs);
      persistState(nextStudents, policies, nextLogs);
    },
    [students, auditLogs, policies, appendLog, persistState],
  );

  const verifyPractical = useCallback(
    (studentId: string) => {
      const target = students.find((s) => s.id === studentId);
      if (!target) return;

      const completedCount = target.completedLessons['gdt-fundamentals']?.length ?? 0;
      const score = target.scores['gdt-fundamentals'] ?? 0;
      const readyForApproval =
        completedCount >= 8 && score >= policies.passPercentage && target.certificateStatus === 'in_progress';

      const nextStudents = students.map((s) =>
        s.id !== studentId
          ? s
          : {
              ...s,
              practicalStatus: 'verified' as const,
              certificateStatus: readyForApproval ? ('pending_approval' as const) : s.certificateStatus,
              activity: [
                {
                  label: 'Practical drawing evaluation verified by instructor',
                  time: 'Just now',
                  icon: 'certificate' as const,
                },
                ...s.activity,
              ],
            },
      );

      const nextLogs = appendLog(auditLogs, {
        code: 'PRACTICAL_VERIFIED',
        category: 'assessments',
        target: `${target.name} · ${target.batchId}`,
        details: `Verified shop-floor practical inspection rubric${readyForApproval ? ' and queued for certificate sign-off' : ''}.`,
        outcome: 'verified',
      });

      setStudents(nextStudents);
      setAuditLogs(nextLogs);
      persistState(nextStudents, policies, nextLogs);
    },
    [students, auditLogs, policies, appendLog, persistState],
  );

  const resetStudentQuizAttempt = useCallback(
    (studentId: string) => {
      const target = students.find((s) => s.id === studentId);
      if (!target) return;

      const nextStudents = students.map((s) =>
        s.id !== studentId
          ? s
          : {
              ...s,
              quizAttempts: Math.max(0, s.quizAttempts - 1),
              activity: [
                {
                  label: 'Instructor granted additional quiz reattempt',
                  time: 'Just now',
                  icon: 'quiz' as const,
                },
                ...s.activity,
              ],
            },
      );

      const nextLogs = appendLog(auditLogs, {
        code: 'QUIZ_ATTEMPT_RESET',
        category: 'assessments',
        target: `${target.name} · ${target.batchId}`,
        details: 'Reset assessment attempt counter for remediation retake under instructor review.',
        outcome: 'updated',
      });

      setStudents(nextStudents);
      setAuditLogs(nextLogs);
      persistState(nextStudents, policies, nextLogs);
    },
    [students, auditLogs, policies, appendLog, persistState],
  );

  const updatePolicies = useCallback(
    (next: AdminPolicySettings) => {
      const nextLogs = appendLog(auditLogs, {
        code: 'POLICY_UPDATED',
        category: 'policies',
        target: `AGI-GDT-01 · ${next.standardBaseline}`,
        details: `Updated rubric: ${next.passPercentage}% pass score, max ${next.maxQuizAttempts === 0 ? 'unlimited' : next.maxQuizAttempts} attempts, sequential unlock ${next.sequentialUnlock ? 'ON' : 'OFF'}, practical gate ${next.practicalRequired ? 'REQUIRED' : 'OPTIONAL'}.`,
        outcome: 'updated',
      });

      setPolicies(next);
      setAuditLogs(nextLogs);
      persistState(students, next, nextLogs);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('acqe-policy-updated'));
      }
    },
    [students, auditLogs, appendLog, persistState],
  );

  const recordExport = useCallback(
    (reportLabel: string, rowCount: number) => {
      const nextLogs = appendLog(auditLogs, {
        code: 'REPORT_EXPORTED',
        category: 'exports',
        target: reportLabel,
        details: `Downloaded UTF-8 CSV report (${rowCount} records) for ISO 9001 training documentation.`,
        outcome: 'verified',
      });
      setAuditLogs(nextLogs);
      persistState(students, policies, nextLogs);
    },
    [students, policies, auditLogs, appendLog, persistState],
  );

  const resetDemoData = useCallback(() => {
    setStudents(initialStudents);
    setPolicies(defaultPolicySettings);
    setAuditLogs(initialAuditLogs);
    setHasCustomChanges(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(new Event('acqe-policy-updated'));
    } catch {
      // Ignore storage removal errors
    }
  }, []);

  const value = useMemo<ManagerStoreValue>(
    () => ({
      students,
      policies,
      auditLogs,
      hasCustomChanges,
      enrollStudent,
      updateCertificateStatus,
      verifyPractical,
      resetStudentQuizAttempt,
      updatePolicies,
      recordExport,
      resetDemoData,
    }),
    [
      students,
      policies,
      auditLogs,
      hasCustomChanges,
      enrollStudent,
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

