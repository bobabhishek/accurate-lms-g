'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock3,
  Eye,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdminPageHeader, ProgressMeter } from '../../components/AdminUi';
import { Badge } from '../../components/ui/badge';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../lib/auth-context';
import { useLmsStore } from '../../lib/lms-store';
import {
  getStudentCourseProgress,
  getStudentCourseScore,
  getTutorCourses,
  getTutorStudents,
} from '../../lib/tutor-data';

export default function TutorCoursesPage() {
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
  const [courseTab, setCourseTab] = useState<'chapters' | 'students'>('chapters');

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
      <AdminPageHeader
        eyebrow="Tutor console · My courses"
        title={
          <>
            Assigned <span className="text-[#C81E2B]">courses</span>
          </>
        }
        description="Courses assigned to your teaching profile, including chapter-level completion, preview links, and enrolled cohort performance."
      />

      {activeCourses.length === 0 && catalog.length === 0 ? (
        <Card className="p-8 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[#687080]" strokeWidth={1.5} />
          <h2 className="mt-3 text-base font-semibold text-[#14161A]">No courses assigned yet</h2>
          <p className="mt-1 text-xs text-[#687080]">
            Contact an Accurate Academy Admin to assign courses to your tutor account.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {activeCourses.map((course) => {
            const enrolled = students.filter((s) => s.enrolledCourses.includes(course.id));
            const avgProgress =
              enrolled.length > 0
                ? Math.round(
                    enrolled.reduce((sum, s) => sum + getStudentCourseProgress(s, course.id), 0) /
                      enrolled.length,
                  )
                : 0;
            const avgScore =
              enrolled.length > 0
                ? Math.round(
                    enrolled.reduce((sum, s) => sum + getStudentCourseScore(s, course.id), 0) /
                      enrolled.length,
                  )
                : 0;
            const completedLearners = enrolled.filter(
              (s) => getStudentCourseProgress(s, course.id) >= 100,
            ).length;

            return (
              <Card key={course.id} className="p-5 sm:p-6 space-y-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-[#C81E2B]">
                        {course.eyebrow}
                      </span>
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} />
                        Assigned
                      </Badge>
                    </div>
                    <h2 className="mt-1.5 text-xl font-semibold text-[#14161A]">{course.title}</h2>
                    <p className="mt-1 text-sm text-[#4E5563] leading-relaxed">
                      {course.description}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#687080]">
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {course.lessons.length} chapters
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {course.totalDuration}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {enrolled.length} enrolled students
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/courses/${course.id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
                    >
                      <span>Open syllabus</span>
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Link>
                    <Link
                      href="/tutor/students"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#C81E2B]"
                    >
                      <span>View enrolled students</span>
                    </Link>
                  </div>
                </div>

                {/* Course Summary KPIs */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Card className="p-4 sm:p-5 bg-white">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-[#687080]">Average course completion</p>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5F6F8] text-[#14161A]">
                        <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-semibold text-[#14161A] tabular-nums">
                      {avgProgress}%
                    </p>
                    <ProgressMeter value={avgProgress} className="mt-3" />
                  </Card>

                  <Card className="p-4 sm:p-5 bg-white">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-[#687080]">
                        Average quiz &amp; assessment score
                      </p>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5F6F8] text-[#C81E2B]">
                        <Target className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-semibold text-[#14161A] tabular-nums">
                      {avgScore}%
                    </p>
                    <p className="mt-2 text-[11px] text-[#687080]">
                      Weighted average across {enrolled.length} enrolled learners
                    </p>
                  </Card>

                  <Card className="p-4 sm:p-5 bg-white">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-[#687080]">Completed learners</p>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-[#16A34A]">
                        <Award className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-semibold text-[#16A34A] tabular-nums">
                      {completedLearners}
                      <span className="text-sm font-normal text-[#687080]">
                        /{enrolled.length}
                      </span>
                    </p>
                    <p className="mt-2 text-[11px] text-[#687080]">
                      Learners with 100% chapter completion
                    </p>
                  </Card>
                </div>

                {/* Interactive Tabs: Chapter Breakdown vs Enrolled Students */}
                <div className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h3 className="text-sm font-semibold text-[#14161A]">
                      {courseTab === 'chapters'
                        ? 'Chapter-wise completion & quiz performance'
                        : 'Enrolled student progress in this course'}
                    </h3>
                    <Tabs
                      value={courseTab}
                      onValueChange={(v) => setCourseTab(v as 'chapters' | 'students')}
                      className="sm:w-72"
                    >
                      <TabsList>
                        <TabsTrigger value="chapters">Chapters ({course.lessons.length})</TabsTrigger>
                        <TabsTrigger value="students">Students ({enrolled.length})</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  {courseTab === 'chapters' ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {course.lessons.map((lesson) => {
                        const chNo = Number(lesson.no);
                        const completedBy = enrolled.filter((s) =>
                          s.completedLessons[course.id]?.includes(chNo),
                        ).length;
                        const completionPct =
                          enrolled.length > 0
                            ? Math.round((completedBy / enrolled.length) * 100)
                            : 0;

                        const scoredStudents = enrolled.filter(
                          (s) => typeof s.chapterScores[chNo] === 'number',
                        );
                        const avgChScore =
                          scoredStudents.length > 0
                            ? Math.round(
                                scoredStudents.reduce(
                                  (sum, s) => sum + (s.chapterScores[chNo] ?? 0),
                                  0,
                                ) / scoredStudents.length,
                              )
                            : null;

                        const isComingSoon = lesson.state === 'coming-soon' || !lesson.videoUrl;

                        return (
                          <Card
                            key={lesson.no}
                            className="flex flex-col justify-between bg-white transition-colors duration-150 hover:border-slate-300"
                          >
                            <CardHeader className="p-4 pb-3 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center rounded-md bg-[#F5F6F8] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#C81E2B]">
                                  CH {lesson.no}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {completionPct === 100 ? (
                                    <Badge variant="success">100% done</Badge>
                                  ) : isComingSoon ? (
                                    <Badge variant="neutral">Upcoming</Badge>
                                  ) : (
                                    <Badge variant="default">{lesson.duration}</Badge>
                                  )}
                                </div>
                              </div>

                              <div>
                                <h4 className="text-sm font-semibold text-[#14161A] leading-snug line-clamp-2">
                                  {lesson.title}
                                </h4>
                                <p className="mt-1 text-xs text-[#687080] line-clamp-2 leading-relaxed">
                                  {lesson.summary}
                                </p>
                              </div>
                            </CardHeader>

                            <CardContent className="p-4 pt-2 space-y-3">
                              <div className="rounded-lg border border-slate-100 bg-[#F9FAFB] p-2.5 space-y-1.5">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-[#687080]">
                                    Cohort completion ({completedBy}/{enrolled.length})
                                  </span>
                                  <span className="font-mono font-semibold text-[#14161A] tabular-nums">
                                    {completionPct}%
                                  </span>
                                </div>
                                <ProgressMeter value={completionPct} />
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1">
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="text-[#687080]">Avg quiz:</span>
                                  <Badge
                                    variant={
                                      avgChScore === null
                                        ? 'neutral'
                                        : avgChScore >= 80
                                        ? 'success'
                                        : 'danger'
                                    }
                                    className="font-mono"
                                  >
                                    {avgChScore !== null ? `${avgChScore}%` : '—'}
                                  </Badge>
                                </div>

                                <Link
                                  href={`/courses/${course.id}/lesson/${lesson.no}`}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-[#14161A] shadow-xs transition-colors hover:border-[#C81E2B] hover:bg-[#C81E2B] hover:text-white"
                                >
                                  <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  <span>Preview</span>
                                </Link>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200/90 overflow-hidden bg-white shadow-sm">
                      <Table aria-label="Course enrolled students">
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead>Student</TableHead>
                            <TableHead>Chapters</TableHead>
                            <TableHead className="w-44">Progress</TableHead>
                            <TableHead>Quiz avg</TableHead>
                            <TableHead className="text-right">Dossier</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {enrolled.map((student) => {
                            const prog = getStudentCourseProgress(student, course.id);
                            const score = getStudentCourseScore(student, course.id);
                            const doneCount = student.completedLessons[course.id]?.length ?? 0;
                            return (
                              <TableRow key={student.id}>
                                <TableCell>
                                  <div className="flex items-center gap-2.5">
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#F5F6F8] text-xs font-semibold text-[#14161A]">
                                      {student.avatar}
                                    </span>
                                    <div>
                                      <p className="text-xs font-semibold text-[#14161A]">
                                        {student.name}
                                      </p>
                                      <p className="text-[11px] text-[#687080]">{student.role}</p>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="font-mono text-xs tabular-nums">
                                  {doneCount}/{course.lessons.length}
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <ProgressMeter value={prog} className="flex-1" />
                                    <span className="font-mono text-xs font-semibold tabular-nums">
                                      {prog}%
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="font-mono text-xs font-semibold tabular-nums">
                                  {score}%
                                </TableCell>
                                <TableCell className="text-right">
                                  <Link
                                    href={`/tutor/students?student=${student.id}`}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B]"
                                  >
                                    <span>Inspect</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  </Link>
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

      {catalog.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#14161A]">
                Assigned Upcoming / Catalog Tracks ({catalog.length})
              </h2>
              <p className="text-xs text-[#687080]">
                Catalog courses assigned to your teaching profile. Video lessons unlock when each track goes live.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {catalog.map((track) => (
              <Card key={track.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-[#C81E2B]">
                    {track.eyebrow}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} />
                      Assigned
                    </Badge>
                    <Badge variant="neutral">Scheduled</Badge>
                  </div>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#14161A]">{track.title}</h3>
                  <p className="mt-1 text-xs text-[#4E5563] leading-relaxed">{track.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#687080]">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {track.units.length} units · {track.lessons.length} chapters
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {track.totalDuration}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
