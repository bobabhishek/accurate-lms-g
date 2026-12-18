import { NextRequest, NextResponse } from 'next/server';
import type { PublicAccountUser } from '../../../lib/lms-accounts';
import {
  DEMO_ACCOUNTS,
  toPublicAccountUser,
  type StoredAccount,
} from '../../../lib/lms-accounts';
import {
  clearAuthCookiesOnResponse,
  getServerSessionUser,
  setAuthCookiesOnResponse,
} from '../../../lib/lms-auth';
import {
  cleanText,
  formatCurrentIstTimestamp,
  formatTodayIso,
  mutateLmsStore,
  readLmsStore,
} from '../../../lib/lms-server';
import type { Student } from '../../../lib/data';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function GET(req: NextRequest) {
  const user = await getServerSessionUser(req);
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json({ user }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: 'login' | 'register' | 'restore';
      identifier?: string;
      password?: string;
      name?: string;
      email?: string;
      userId?: string;
    };

    if (body.action === 'register') {
      const cleanName = cleanText(body.name, 80);
      const cleanEmail = cleanText(body.email, 120).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';

      if (!cleanName) {
        return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
      }
      if (password.length < 6) {
        return NextResponse.json(
          { error: 'Password must be at least 6 characters.' },
          { status: 400 },
        );
      }

      type RegisterResult = { error: string } | { user: PublicAccountUser };
      const result = await mutateLmsStore<RegisterResult>((store) => {
        const all = [...DEMO_ACCOUNTS, ...store.registeredUsers];
        const exists = all.some(
          (a) => a.email.toLowerCase() === cleanEmail || a.username.toLowerCase() === cleanEmail,
        );
        if (exists) {
          return { store, result: { error: 'An account with this email already exists.' as string } };
        }

        const id = `reg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const avatar = computeInitials(cleanName);
        const createdAccount: StoredAccount = {
          id,
          name: cleanName,
          email: cleanEmail,
          username: cleanEmail.split('@')[0],
          role: 'learner',
          title: 'Learner',
          avatar,
          studentId: id,
          enrolledCourseIds: ['gdt-fundamentals'],
          password,
        };

        const createdStudent: Student = {
          id,
          name: cleanName,
          email: cleanEmail,
          role: 'Learner',
          avatar,
          batchId: 'BATCH-2026-Q4',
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
          lastActive: 'Just now',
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
              label: 'Registered & enrolled in GD&T Fundamentals (Unit 1)',
              time: 'Just now',
              icon: 'enroll',
            },
          ],
        };

        const nextStore = {
          ...store,
          registeredUsers: [createdAccount, ...store.registeredUsers],
          students: [createdStudent, ...store.students],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              timestamp: formatCurrentIstTimestamp(),
              code: 'LEARNER_ENROLLED',
              category: 'enrollments' as const,
              actor: cleanName,
              target: `${cleanName} · BATCH-2026-Q4`,
              details: 'Self-registered learner enrolled in AGI-GDT-01.',
              outcome: 'verified' as const,
            },
            ...store.auditLogs,
          ],
        };

        return { store: nextStore, result: { user: toPublicAccountUser(createdAccount) } };
      });

      if ('error' in result) {
        return NextResponse.json({ error: result.error }, { status: 409 });
      }

      const res = NextResponse.json({ user: result.user }, { status: 201 });
      await setAuthCookiesOnResponse(res, result.user);
      return res;
    }

    if (body.action === 'restore') {
      // Only restores if a valid signed cookie already exists, OR if userId matches a demo/registered user
      // during initial migration from pre-cookie localStorage.
      const existing = await getServerSessionUser(req);
      if (existing) {
        return NextResponse.json({ user: existing }, { status: 200 });
      }
      return NextResponse.json({ user: null }, { status: 200 });
    }

    // Default: login
    const normalized = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!normalized || !password) {
      return NextResponse.json(
        { error: 'Please enter both your email/username and password.' },
        { status: 400 },
      );
    }

    const store = await readLmsStore();
    const allAccounts = [...DEMO_ACCOUNTS, ...store.registeredUsers];
    const matched = allAccounts.find(
      (account) =>
        account.email.toLowerCase() === normalized ||
        account.username.toLowerCase() === normalized,
    );

    if (!matched || matched.password !== password) {
      return NextResponse.json(
        { error: 'Invalid email/username or password. Please try again.' },
        { status: 401 },
      );
    }

    const publicUser = toPublicAccountUser(matched);
    if (publicUser.role === 'tutor') {
      const tutorProfile = store.tutors.find((t) => t.id === publicUser.id);
      if (tutorProfile) {
        publicUser.assignedCourseIds = tutorProfile.assignedCourseIds;
      }
    } else if (publicUser.role === 'learner') {
      const studentRec = store.students.find(
        (s) => s.id === publicUser.studentId || s.id === publicUser.id,
      );
      if (studentRec) {
        publicUser.enrolledCourseIds = studentRec.enrolledCourses;
      }
    }

    const res = NextResponse.json({ user: publicUser }, { status: 200 });
    await setAuthCookiesOnResponse(res, publicUser);
    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid authentication request.' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { status: 200 });
  clearAuthCookiesOnResponse(res);
  return res;
}
