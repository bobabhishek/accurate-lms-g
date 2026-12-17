import { NextRequest, NextResponse } from 'next/server';
import { getServerSessionUser } from '../../../lib/lms-auth';
import { buildScopedStateForUser, cleanText, mutateLmsStore } from '../../../lib/lms-server';
import type { ScopedLmsStateResponse, TutorStudentNote } from '../../../lib/lms-types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const user = await getServerSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (user.role !== 'tutor' && user.role !== 'admin') {
    return NextResponse.json(
      { error: 'Only Tutors and Admins can record support notes.' },
      { status: 403 },
    );
  }

  let body: { studentId?: string; courseId?: string; note?: string };
  try {
    body = (await req.json()) as { studentId?: string; courseId?: string; note?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const studentId = cleanText(body.studentId, 80);
  const courseId = cleanText(body.courseId, 80) || 'gdt-fundamentals';
  const noteText = cleanText(body.note, 1000);

  if (!studentId || !noteText) {
    return NextResponse.json({ error: 'Student ID and note text are required.' }, { status: 400 });
  }

  type NoteMutationResult =
    | { status: number; error: string }
    | { status: number; state: ScopedLmsStateResponse };

  const outcome = await mutateLmsStore<NoteMutationResult>((store) => {
    if (user.role === 'tutor') {
      const tutor = store.tutors.find((t) => t.id === user.id);
      const assigned = tutor?.assignedCourseIds ?? [];
      if (!assigned.includes(courseId)) {
        return {
          store,
          result: { status: 403, error: 'You are not assigned to this course.' },
        };
      }
    }

    const student = store.students.find((s) => s.id === studentId);
    if (!student || !student.enrolledCourses.includes(courseId)) {
      return {
        store,
        result: { status: 404, error: 'Student is not enrolled in this course.' },
      };
    }

    const created: TutorStudentNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId,
      courseId,
      note: noteText,
      createdAt: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      author: user.name,
      authorId: user.id,
    };

    const nextStore = {
      ...store,
      tutorNotes: [created, ...store.tutorNotes],
    };

    return {
      store: nextStore,
      result: { status: 201, state: buildScopedStateForUser(nextStore, user) },
    };
  });

  if ('error' in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }
  return NextResponse.json(outcome.state, {
    status: 201,
    headers: { 'Cache-Control': 'no-store' },
  });
}
