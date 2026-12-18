'use client';

import {
  BookOpen,
  CheckCircle2,
  GraduationCap,
  MessageSquare,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdminPageHeader, ProgressMeter } from '../../components/AdminUi';
import AdminQaOversightCard from '../../components/AdminQaOversightCard';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table';
import { catalogCourses } from '../../lib/data';
import { useManagerStore } from '../../lib/manager-store';

export default function TutorManagementPage() {
  const { tutors, students, tutorNotes, assignTutorCourse, unassignTutorCourse } =
    useManagerStore();
  const [notice, setNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const handleToggleCourse = async (
    tutorId: string,
    tutorEmail: string,
    courseId: string,
    courseTitle: string,
    currentlyAssigned: boolean,
  ) => {
    const key = `${tutorId}:${courseId}`;
    setBusyKey(key);
    const res = currentlyAssigned
      ? await unassignTutorCourse(tutorId, courseId)
      : await assignTutorCourse(tutorId, courseId);
    setBusyKey(null);
    if (res.ok) {
      const syncInfo = (
        res as { routingSync?: { synced: boolean; updatedQuestions?: number; error?: string } }
      ).routingSync;
      if (syncInfo && !syncInfo.synced) {
        setNotice(
          `${
            currentlyAssigned ? 'Removed' : 'Assigned'
          } "${courseTitle}" for ${tutorEmail}, but backend Q&A routing sync failed: ${
            syncInfo.error || 'Unknown error'
          }.`,
        );
      } else {
        const syncedCount =
          typeof syncInfo?.updatedQuestions === 'number'
            ? ` (${syncInfo.updatedQuestions} Q&A routing record${
                syncInfo.updatedQuestions === 1 ? '' : 's'
              } synced)`
            : '';
        setNotice(
          currentlyAssigned
            ? `Removed "${courseTitle}" from ${tutorEmail}.${syncedCount}`
            : `Assigned "${courseTitle}" to ${tutorEmail}.${syncedCount}`,
        );
      }
    } else {
      setNotice(res.error || 'Unable to update course assignment.');
    }
  };

  const recentNotes = useMemo(() => tutorNotes.slice(0, 6), [tutorNotes]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
      <AdminPageHeader
        eyebrow="Admin console · Tutor management"
        title={
          <>
            Tutor <span className="text-[#C81E2B]">assignments</span> &amp; course access
          </>
        }
        description="Assign or remove courses for Tutor accounts. Changes take effect in the Tutor dashboard and restrict student roster visibility to assigned courses."
        notice={notice}
      />

      {tutors.length === 0 ? (
        <Card className="p-8 text-center">
          <GraduationCap className="mx-auto h-8 w-8 text-[#687080]" strokeWidth={1.5} />
          <h2 className="mt-3 text-base font-semibold text-[#14161A]">No tutors configured</h2>
          <p className="mt-1 text-xs text-[#687080]">
            Tutor accounts will appear here once initialized in the LMS store.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {tutors.map((tutor) => {
            const assignedSet = new Set(tutor.assignedCourseIds);
            const assignedStudents = students.filter((s) =>
              s.enrolledCourses.some((cid) => assignedSet.has(cid)),
            );
            const avgProgress =
              assignedStudents.length > 0
                ? Math.round(
                    assignedStudents.reduce(
                      (sum, s) => sum + (s.progress['gdt-fundamentals'] ?? 0),
                      0,
                    ) / assignedStudents.length,
                  )
                : 0;

            return (
              <Card key={tutor.id} className="p-5 sm:p-6 space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/80 pb-5">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-[#F5F6F8] text-sm font-semibold text-[#14161A]">
                      {tutor.avatar}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-[#14161A] truncate">
                          {tutor.name}
                        </h2>
                        <Badge variant="neutral">Tutor</Badge>
                      </div>
                      <p className="text-xs font-mono text-[#4E5563] truncate">{tutor.email}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#687080]">
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-[#C81E2B]" strokeWidth={1.5} />
                      <strong className="text-[#14161A] tabular-nums">
                        {tutor.assignedCourseIds.length}
                      </strong>{' '}
                      assigned courses
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#14161A]" strokeWidth={1.5} />
                      <strong className="text-[#14161A] tabular-nums">
                        {assignedStudents.length}
                      </strong>{' '}
                      enrolled students
                    </span>
                  </div>
                </div>

                {/* Course Assignment Grid */}
                <div>
                  <h3 className="text-sm font-semibold text-[#14161A]">
                    Course Access &amp; Assignments
                  </h3>
                  <p className="mt-0.5 text-xs text-[#687080]">
                    Toggle course access for this Tutor account. Unassigned courses are hidden from
                    My Courses and My Students.
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {catalogCourses.map((course) => {
                      const isAssigned = assignedSet.has(course.id);
                      const isBusy = busyKey === `${tutor.id}:${course.id}`;
                      const enrolledCount = students.filter((s) =>
                        s.enrolledCourses.includes(course.id),
                      ).length;

                      return (
                        <div
                          key={course.id}
                          className={`rounded-xl border p-4 transition-colors ${
                            isAssigned
                              ? 'border-emerald-200 bg-emerald-50/30'
                              : 'border-slate-200/90 bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-mono text-[11px] font-medium text-[#C81E2B]">
                                {course.courseCode}
                              </span>
                              <h4 className="mt-0.5 text-sm font-semibold text-[#14161A] leading-snug">
                                {course.shortTitle}
                              </h4>
                            </div>
                            {isAssigned ? (
                              <Badge variant="success">
                                <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} />
                                Assigned
                              </Badge>
                            ) : (
                              <Badge variant="neutral">Unassigned</Badge>
                            )}
                          </div>

                          <p className="mt-2 text-xs text-[#687080]">
                            {course.lessons.length} chapters · {enrolledCount} enrolled learners
                          </p>

                          <div className="mt-3">
                            <Button
                              type="button"
                              size="sm"
                              variant={isAssigned ? 'outline' : 'primary'}
                              disabled={isBusy}
                              onClick={() =>
                                handleToggleCourse(
                                  tutor.id,
                                  tutor.email,
                                  course.id,
                                  course.shortTitle,
                                  isAssigned,
                                )
                              }
                              className="w-full justify-center"
                            >
                              {isAssigned ? (
                                <>
                                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  <span>Remove assignment</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  <span>Assign course</span>
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Assigned Cohort Summary */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#14161A]">
                      Assigned Student Cohort ({assignedStudents.length})
                    </h3>
                    <span className="text-xs text-[#687080] tabular-nums">
                      Avg completion: <strong className="text-[#14161A]">{avgProgress}%</strong>
                    </span>
                  </div>

                  {assignedStudents.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-[#F9FAFB] p-6 text-center text-xs text-[#687080]">
                      No students are currently visible to this tutor because no courses with
                      enrolled learners are assigned.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200/90">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Student</TableHead>
                            <TableHead>Batch</TableHead>
                            <TableHead>Progress</TableHead>
                            <TableHead>Score</TableHead>
                            <TableHead>Last active</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {assignedStudents.map((s) => {
                            const prog = s.progress['gdt-fundamentals'] ?? 0;
                            const score = s.scores['gdt-fundamentals'] ?? 0;
                            return (
                              <TableRow key={s.id}>
                                <TableCell>
                                  <div className="flex items-center gap-2.5">
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-[#F5F6F8] text-[11px] font-semibold text-[#14161A]">
                                      {s.avatar}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-[#14161A] truncate">
                                        {s.name}
                                      </p>
                                      <p className="text-[11px] text-[#687080] truncate">
                                        {s.role}
                                      </p>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="font-mono text-xs text-[#4E5563]">
                                  {s.batchId}
                                </TableCell>
                                <TableCell className="min-w-[140px]">
                                  <div className="flex items-center gap-2">
                                    <ProgressMeter value={prog} className="flex-1" />
                                    <span className="text-xs font-mono font-medium text-[#14161A] tabular-nums">
                                      {prog}%
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="font-mono text-xs font-medium text-[#14161A] tabular-nums">
                                  {score}%
                                </TableCell>
                                <TableCell className="text-xs text-[#687080]">
                                  {s.lastActive}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Q&A Routing & Unassigned Questions Oversight */}
      <AdminQaOversightCard />

      {/* Recent Tutor Support Notes (Admin visibility) */}
      <Card className="p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.5} />
          <h2 className="text-base font-semibold text-[#14161A]">
            Recent Tutor Support Notes
          </h2>
        </div>
        {recentNotes.length === 0 ? (
          <p className="text-xs text-[#687080]">
            No tutor support notes have been recorded yet. Notes saved by Tutors in the Student
            Dossier appear here for Admin oversight.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {recentNotes.map((note) => {
              const studentName =
                students.find((s) => s.id === note.studentId)?.name ?? note.studentId;
              return (
                <div
                  key={note.id}
                  className="rounded-xl border border-slate-200/80 bg-[#F9FAFB] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#14161A]">{studentName}</span>
                    <span className="text-[11px] text-[#687080]">{note.createdAt}</span>
                  </div>
                  <p className="mt-1 text-[#4E5563] leading-relaxed">{note.note}</p>
                  <p className="mt-1.5 text-[11px] text-[#687080]">Recorded by {note.author}</p>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
