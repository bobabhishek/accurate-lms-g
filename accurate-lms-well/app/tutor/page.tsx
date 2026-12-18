'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock3,
  FileCheck2,
  GraduationCap,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdminPageHeader, ProgressMeter } from '../components/AdminUi';
import TutorStudentDossierSheet from '../components/TutorStudentDossierSheet';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
import { useAuth } from '../lib/auth-context';
import { type Student } from '../lib/data';
import { useLmsStore } from '../lib/lms-store';
import {
  getStudentCourseProgress,
  getStudentCourseScore,
  getTutorCourses,
  getTutorStudents,
  isStudentFallingBehind,
} from '../lib/tutor-data';

type KpiFocus = 'courses' | 'students' | 'completion' | 'certification';

export default function TutorOverviewPage() {
  const { user } = useAuth();
  const { students: liveStudents, tutors } = useLmsStore();
  const tutorProfile = tutors.find((t) => t.id === user?.id) ?? tutors[0];
  const assignedIds = tutorProfile?.assignedCourseIds ?? user?.assignedCourseIds;
  const { activeCourses, catalog } = useMemo(
    () => getTutorCourses(assignedIds),
    [assignedIds],
  );
  const students = useMemo(
    () => getTutorStudents(assignedIds, liveStudents),
    [assignedIds, liveStudents],
  );

  const primaryCourse = activeCourses[0];
  const primaryCourseId = primaryCourse?.id ?? 'gdt-fundamentals';
  const totalChapters = primaryCourse?.lessons.length ?? 9;

  const [kpiFocus, setKpiFocus] = useState<KpiFocus>('students');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const selectedStudent: Student | null = useMemo(() => {
    if (!selectedStudentId) return null;
    return students.find((s) => s.id === selectedStudentId) ?? null;
  }, [selectedStudentId, students]);

  const metrics = useMemo(() => {
    const totalStudents = students.length;
    const activelyLearning = students.filter((s) => s.status === 'active').length;
    const fallingBehindList = students.filter((s) => isStudentFallingBehind(s, primaryCourseId));
    const completedCount = students.filter(
      (s) => s.status === 'completed' || getStudentCourseProgress(s, primaryCourseId) >= 100,
    ).length;
    const certReadyCount = students.filter(
      (s) =>
        s.certificateStatus === 'issued' ||
        s.certificateStatus === 'pending_approval' ||
        s.projectedCertWindow === 'certified' ||
        s.projectedCertWindow === '1-2_weeks',
    ).length;

    const avgCompletion =
      totalStudents > 0
        ? Math.round(
            students.reduce((sum, s) => sum + getStudentCourseProgress(s, primaryCourseId), 0) /
              totalStudents,
          )
        : 0;

    return {
      totalCourses: activeCourses.length + catalog.length,
      totalStudents,
      activelyLearning,
      fallingBehindList,
      completedCount,
      certReadyCount,
      avgCompletion,
    };
  }, [activeCourses.length, catalog.length, primaryCourseId, students]);

  const focusedStudents = useMemo(() => {
    if (kpiFocus === 'completion') {
      return [...students].sort(
        (a, b) =>
          getStudentCourseProgress(b, primaryCourseId) -
          getStudentCourseProgress(a, primaryCourseId),
      );
    }
    if (kpiFocus === 'certification') {
      return [...students].sort((a, b) => {
        const order = { issued: 0, pending_approval: 1, in_progress: 2, hold: 3, revoked: 4 };
        return order[a.certificateStatus] - order[b.certificateStatus];
      });
    }
    return students;
  }, [kpiFocus, primaryCourseId, students]);

  const recentActivities = useMemo(() => {
    return students
      .flatMap((student) =>
        student.activity.slice(0, 1).map((item, idx) => ({
          id: `${student.id}-${idx}`,
          studentId: student.id,
          studentName: student.name,
          studentRole: student.role,
          avatar: student.avatar,
          action: item.label,
          type: item.icon,
          timestamp: item.time,
        })),
      )
      .slice(0, 6);
  }, [students]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
      <AdminPageHeader
        eyebrow="Tutor console · Teaching overview"
        title={
          <>
            Welcome back, <span className="text-[#C81E2B]">{user?.name ?? 'Course Tutor'}</span>
          </>
        }
        description="Click any summary card below to inspect course cohorts, completion rankings, or certification readiness."
        actions={
          <>
            <Link
              href="/tutor/courses"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
            >
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>My Courses</span>
            </Link>
            <Link
              href="/tutor/students"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#C81E2B]"
            >
              <span>View My Students</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </>
        }
      />

      {/* Interactive KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            {
              id: 'courses' as const,
              label: 'Assigned courses',
              value: String(metrics.totalCourses),
              subtext:
                [...activeCourses.map((c) => c.shortTitle), ...catalog.map((c) => c.shortTitle)].join(
                  ', ',
                ) || 'No courses',
              icon: <BookOpen className="h-4 w-4" strokeWidth={1.5} />,
              toneClass: 'text-[#14161A]',
            },
            {
              id: 'students' as const,
              label: 'Enrolled students',
              value: String(metrics.totalStudents),
              subtext: `${metrics.activelyLearning} active · ${metrics.completedCount} completed`,
              icon: <Users className="h-4 w-4" strokeWidth={1.5} />,
              toneClass: 'text-[#14161A]',
            },
            {
              id: 'completion' as const,
              label: 'Overall completion',
              value: `${metrics.avgCompletion}%`,
              subtext: 'Click to view cohort ranking',
              icon: <TrendingUp className="h-4 w-4" strokeWidth={1.5} />,
              toneClass: metrics.avgCompletion >= 70 ? 'text-[#16A34A]' : 'text-[#14161A]',
            },
            {
              id: 'certification' as const,
              label: 'Certification readiness',
              value: `${metrics.certReadyCount}/${metrics.totalStudents}`,
              subtext: `${metrics.fallingBehindList.length} students falling behind`,
              icon: <Award className="h-4 w-4" strokeWidth={1.5} />,
              toneClass: metrics.fallingBehindList.length > 0 ? 'text-[#C81E2B]' : 'text-[#16A34A]',
            },
          ] as const
        ).map((tile) => {
          const active = kpiFocus === tile.id;
          return (
            <button
              key={tile.id}
              type="button"
              aria-pressed={active}
              onClick={() => setKpiFocus(tile.id)}
              className={`min-h-[112px] text-left rounded-xl border bg-white p-4 sm:p-5 flex flex-col justify-between transition-all ${
                active
                  ? 'border-[#C81E2B] ring-2 ring-[#C81E2B]/15'
                  : 'border-slate-200/90 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs font-medium text-[#687080] leading-tight">
                  {tile.label}
                </span>
                <span className={active ? 'text-[#C81E2B]' : 'text-[#687080]'}>{tile.icon}</span>
              </div>
              <div className="mt-3 w-full">
                <p
                  className={`text-2xl sm:text-[28px] font-semibold tracking-[-0.01em] tabular-nums leading-none ${tile.toneClass}`}
                >
                  {tile.value}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-[#687080] truncate">{tile.subtext}</p>
                  <span className="text-[11px] font-medium text-[#C81E2B] shrink-0">
                    {active ? 'Viewing' : 'Inspect'}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Interactive KPI Drill-Down Table */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/80 px-5 sm:px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#14161A]">
              {kpiFocus === 'courses'
                ? 'Assigned courses breakdown'
                : kpiFocus === 'completion'
                ? 'Cohort completion ranking'
                : kpiFocus === 'certification'
                ? 'Certification readiness pipeline'
                : 'Enrolled students overview'}
            </h2>
            <p className="text-xs text-[#687080]">
              {kpiFocus === 'courses'
                ? 'Courses currently assigned to your teaching profile.'
                : 'Click any student row to inspect their full progress dossier.'}
            </p>
          </div>
          <Link
            href={kpiFocus === 'courses' ? '/tutor/courses' : '/tutor/students'}
            className="text-xs font-medium text-[#C81E2B] hover:underline shrink-0"
          >
            {kpiFocus === 'courses' ? 'Open My Courses →' : 'Open full roster →'}
          </Link>
        </div>

        {kpiFocus === 'courses' ? (
          <Table aria-label="Assigned courses summary">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Course</TableHead>
                <TableHead>Chapters</TableHead>
                <TableHead>Enrolled</TableHead>
                <TableHead className="w-44">Avg completion</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeCourses.map((course) => {
                const enrolled = students.filter((s) => s.enrolledCourses.includes(course.id));
                const avg =
                  enrolled.length > 0
                    ? Math.round(
                        enrolled.reduce((sum, s) => sum + getStudentCourseProgress(s, course.id), 0) /
                          enrolled.length,
                      )
                    : 0;
                return (
                  <TableRow key={course.id}>
                    <TableCell>
                      <p className="font-semibold text-[#14161A]">{course.title}</p>
                      <p className="text-xs text-[#687080]">{course.eyebrow}</p>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{course.lessons.length}</TableCell>
                    <TableCell className="font-mono text-xs">{enrolled.length} learners</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <ProgressMeter value={avg} className="flex-1" />
                        <span className="font-mono text-xs font-semibold tabular-nums">{avg}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href="/tutor/courses"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B]"
                      >
                        <span>Manage</span>
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <Table aria-label="Focused student cohort table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Student</TableHead>
                <TableHead>Chapters</TableHead>
                <TableHead className="w-44">Progress</TableHead>
                <TableHead>Quiz avg</TableHead>
                <TableHead>Certification</TableHead>
                <TableHead className="text-right">Dossier</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {focusedStudents.map((student) => {
                const prog = getStudentCourseProgress(student, primaryCourseId);
                const score = getStudentCourseScore(student, primaryCourseId);
                const doneCount = student.completedLessons[primaryCourseId]?.length ?? 0;
                const behind = isStudentFallingBehind(student, primaryCourseId);

                return (
                  <TableRow
                    key={student.id}
                    onClick={() => setSelectedStudentId(student.id)}
                    className="cursor-pointer"
                  >
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/90 bg-[#F5F6F8] text-xs font-semibold text-[#14161A]">
                          {student.avatar}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#14161A] truncate">
                            {student.name}
                          </p>
                          <p className="text-[11px] text-[#687080] truncate">{student.role}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {doneCount}/{totalChapters}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <ProgressMeter value={prog} className="flex-1" />
                        <span className="w-8 text-right font-mono text-xs font-semibold tabular-nums">
                          {prog}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold tabular-nums">
                      {score}%
                    </TableCell>
                    <TableCell>
                      {behind ? (
                        <Badge variant="danger">Needs support</Badge>
                      ) : student.certificateStatus === 'issued' ? (
                        <Badge variant="success">Issued</Badge>
                      ) : student.certificateStatus === 'pending_approval' ? (
                        <Badge variant="default">Pending approval</Badge>
                      ) : (
                        <Badge variant="neutral">In progress</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStudentId(student.id);
                        }}
                      >
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Balanced Two-Column Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Students Requiring Attention */}
        <Card className="lg:col-span-5 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#14161A]">
                Students requiring attention
              </h2>
              <p className="mt-0.5 text-xs text-[#687080]">
                Flagged by low consistency or idle progress below 70%.
              </p>
            </div>
            <Link
              href="/tutor/students?filter=behind"
              className="text-xs font-medium text-[#C81E2B] hover:underline shrink-0"
            >
              View all
            </Link>
          </div>

          {metrics.fallingBehindList.length === 0 ? (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-3 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" strokeWidth={1.5} />
              <span>All assigned students are currently on track.</span>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {metrics.fallingBehindList.map((student) => {
                const prog = getStudentCourseProgress(student, primaryCourseId);
                return (
                  <div
                    key={student.id}
                    className="rounded-lg border border-rose-200/70 bg-rose-50/30 p-3.5 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#14161A]">
                          {student.avatar}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#14161A] truncate">
                            {student.name}
                          </p>
                          <p className="text-[11px] text-[#687080] truncate">
                            {student.role} · Last active {student.lastActive}
                          </p>
                        </div>
                      </div>
                      <Badge variant="danger">
                        <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
                        Needs support
                      </Badge>
                    </div>

                    <div className="flex items-center gap-3">
                      <ProgressMeter value={prog} className="flex-1" />
                      <span className="font-mono text-xs font-semibold text-[#14161A] tabular-nums">
                        {prog}%
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedStudentId(student.id)}
                      >
                        Review
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Recent Student Activity Table */}
        <Card className="lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 sm:px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-[#14161A]">Recent student activity</h2>
              <p className="mt-0.5 text-xs text-[#687080]">
                Latest chapter completions, quiz scores, and certificate milestones.
              </p>
            </div>
            <Clock3 className="h-4 w-4 text-[#687080]" strokeWidth={1.5} />
          </div>

          <Table aria-label="Recent student activity">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Student</TableHead>
                <TableHead>Milestone</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentActivities.map((item) => (
                <TableRow
                  key={item.id}
                  onClick={() => setSelectedStudentId(item.studentId)}
                  className="cursor-pointer"
                >
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-[#F5F6F8] text-[11px] font-semibold text-[#14161A]">
                        {item.avatar}
                      </span>
                      <span className="text-xs font-semibold text-[#14161A] whitespace-nowrap">
                        {item.studentName}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-[#4E5563] max-w-[260px] truncate">
                    {item.action}
                  </TableCell>
                  <TableCell>
                    <Badge variant={item.type === 'certificate' ? 'success' : 'neutral'}>
                      {item.type === 'certificate' ? (
                        <FileCheck2 className="h-3 w-3" strokeWidth={1.5} />
                      ) : (
                        <GraduationCap className="h-3 w-3" strokeWidth={1.5} />
                      )}
                      {item.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-[11px] text-[#687080] whitespace-nowrap">
                    {item.timestamp}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>

      {/* Full Student Dossier Sheet */}
      <TutorStudentDossierSheet
        student={selectedStudent}
        course={primaryCourse}
        tutorName={user?.name}
        onClose={() => setSelectedStudentId(null)}
      />
    </div>
  );
}
