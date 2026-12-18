'use client';

import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock3,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Sheet, SheetBody, SheetHeader } from './ui/sheet';
import { type CourseDetail, type Student } from '../lib/data';
import { useLmsStore } from '../lib/lms-store';
import {
  getStudentCourseProgress,
  getStudentCourseScore,
  isStudentFallingBehind,
} from '../lib/tutor-data';

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function TutorStudentDossierSheet({
  student,
  course,
  tutorName,
  onClose,
  onNoteSaved,
}: {
  student: Student | null;
  course?: CourseDetail;
  tutorName?: string | null;
  onClose: () => void;
  onNoteSaved?: (studentName: string) => void;
}) {
  const primaryCourseId = course?.id ?? 'gdt-fundamentals';
  const totalChapters = course?.lessons.length ?? 9;

  const { tutorNotes, postTutorNote } = useLmsStore();
  const [noteInput, setNoteInput] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);

  const studentNotes = useMemo(() => {
    if (!student) return [];
    return tutorNotes.filter((n) => n.studentId === student.id);
  }, [tutorNotes, student]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !noteInput.trim() || noteSaving) return;
    setNoteSaving(true);
    const res = await postTutorNote({
      studentId: student.id,
      courseId: primaryCourseId,
      note: noteInput.trim(),
    });
    setNoteSaving(false);
    if (res.ok) {
      setNoteInput('');
      onNoteSaved?.(student.name);
    }
  };

  return (
    <Sheet
      open={Boolean(student)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      ariaLabel={student ? `${student.name} student dossier` : 'Student dossier'}
    >
      {student && (
        <>
          <SheetHeader onClose={onClose}>
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-[#F5F6F8] text-sm font-semibold text-[#14161A]">
                {student.avatar}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-[#14161A] truncate">
                    {student.name}
                  </h2>
                  {isStudentFallingBehind(student, primaryCourseId) ? (
                    <Badge variant="danger">Needs support</Badge>
                  ) : getStudentCourseProgress(student, primaryCourseId) >= 100 ? (
                    <Badge variant="success">Completed</Badge>
                  ) : (
                    <Badge variant="neutral">On track</Badge>
                  )}
                </div>
                <p className="text-xs text-[#687080] truncate">{student.email}</p>
                <p className="mt-0.5 text-xs text-[#4E5563]">
                  {student.role} · Batch {student.batchId} · Enrolled {student.enrolledAt}
                </p>
              </div>
            </div>
          </SheetHeader>

          <SheetBody>
            {/* KPI Summary Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200/80 bg-[#F9FAFB] p-3">
                <p className="text-[11px] text-[#687080]">Progress</p>
                <p className="mt-1 text-lg font-semibold text-[#14161A] tabular-nums">
                  {getStudentCourseProgress(student, primaryCourseId)}%
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-[#F9FAFB] p-3">
                <p className="text-[11px] text-[#687080]">Assessment avg</p>
                <p className="mt-1 text-lg font-semibold text-[#14161A] tabular-nums">
                  {getStudentCourseScore(student, primaryCourseId)}%
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-[#F9FAFB] p-3">
                <p className="text-[11px] text-[#687080]">Chapters</p>
                <p className="mt-1 text-lg font-semibold text-[#14161A] tabular-nums">
                  {student.completedLessons[primaryCourseId]?.length ?? 0}/{totalChapters}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-[#F9FAFB] p-3">
                <p className="text-[11px] text-[#687080]">Study time</p>
                <p className="mt-1 text-lg font-semibold text-[#14161A] tabular-nums">
                  {formatMinutes(student.timeSpentMinutes)}
                </p>
              </div>
            </div>

            {/* Certification & Engagement Strip */}
            <div className="rounded-xl border border-slate-200/80 bg-[#F9FAFB] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#14161A]">
                <Award className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.5} />
                <span>
                  Certification:{' '}
                  <strong className="capitalize">
                    {student.certificateStatus.replace(/_/g, ' ')}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-4 text-[#687080]">
                <span>
                  Consistency:{' '}
                  <strong className="font-mono text-[#14161A]">
                    {student.consistencyScore}%
                  </strong>
                </span>
                <span>
                  1st-try pass:{' '}
                  <strong className="font-mono text-[#14161A]">
                    {student.firstAttemptPassRate}%
                  </strong>
                </span>
              </div>
            </div>

            {/* Chapter-by-Chapter Quiz Scores */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#14161A] inline-flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-[#C81E2B]" strokeWidth={1.5} />
                  <span>Chapter completion &amp; quiz scores</span>
                </h3>
                <span className="text-[11px] text-[#687080]">
                  {course?.shortTitle ?? 'GD&T Fundamentals'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: totalChapters }, (_, i) => i + 1).map((ch) => {
                  const done = student.completedLessons[primaryCourseId]?.includes(ch);
                  const chScore = student.chapterScores[ch];
                  return (
                    <div
                      key={ch}
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        done
                          ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                          : 'border-slate-200/80 bg-[#F9FAFB] text-[#687080]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px]">Ch 0{ch}</span>
                        {done && (
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" strokeWidth={1.75} />
                        )}
                      </div>
                      <p className="mt-1 font-mono font-semibold tabular-nums">
                        {typeof chScore === 'number' ? `${chScore}%` : done ? 'Done' : '—'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Learning Activity */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#14161A] inline-flex items-center gap-1.5 mb-2.5">
                <Clock3 className="h-3.5 w-3.5 text-[#687080]" strokeWidth={1.5} />
                <span>Recent activity</span>
              </h3>
              {student.activity.length === 0 ? (
                <p className="text-xs text-[#687080]">No recent activity logged.</p>
              ) : (
                <ul className="space-y-2">
                  {student.activity.slice(0, 4).map((act, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-[#F9FAFB] px-3 py-2 text-xs"
                    >
                      <span className="text-[#14161A] truncate">{act.label}</span>
                      <span className="text-[11px] text-[#687080] shrink-0">{act.time}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Learning Support Notes */}
            <div className="border-t border-slate-200 pt-5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#14161A]">
                <MessageSquarePlus className="h-3.5 w-3.5 text-[#C81E2B]" strokeWidth={1.5} />
                <span>Learning support &amp; feedback notes</span>
              </div>

              <form onSubmit={handleAddNote} className="mt-2.5 flex gap-2">
                <Input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add feedback or follow-up note..."
                  className="h-9 flex-1 bg-[#F5F6F8] text-xs focus-visible:bg-white"
                />
                <Button type="submit" size="md">
                  <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Save</span>
                </Button>
              </form>

              {studentNotes.length === 0 ? (
                <p className="mt-2.5 text-[11px] text-[#687080]">
                  No tutor notes recorded for this student yet (shared with Tutors and Admins only).
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {studentNotes.map((n) => (
                    <li
                      key={n.id}
                      className="rounded-lg border border-slate-200/80 bg-[#F9FAFB] p-2.5 text-xs"
                    >
                      <p className="text-[#14161A]">{n.note}</p>
                      <p className="mt-1 text-[10px] text-[#687080]">
                        {n.author} · {n.createdAt}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </SheetBody>
        </>
      )}
    </Sheet>
  );
}
