'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  Award,
  BarChart3,
  MessageSquare,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdminPageHeader, MetricTile, ProgressMeter } from '../../components/AdminUi';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';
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
  getTutorCourseQuality,
  getTutorCourses,
  getTutorStudents,
  isStudentFallingBehind,
} from '../../lib/tutor-data';

export default function TutorEngagementPage() {
  const { user } = useAuth();
  const { students: liveStudents, tutors, courseRatings, chapterRatings } = useLmsStore();
  const assignedIds = tutors[0]?.assignedCourseIds ?? user?.assignedCourseIds;
  const { activeCourses } = useMemo(
    () => getTutorCourses(assignedIds),
    [assignedIds],
  );
  const students = useMemo(
    () => getTutorStudents(assignedIds, liveStudents),
    [assignedIds, liveStudents],
  );

  const primaryCourse = activeCourses[0];
  const primaryCourseId = primaryCourse?.id ?? 'gdt-fundamentals';

  const quality = useMemo(
    () =>
      getTutorCourseQuality(
        primaryCourse,
        students,
        primaryCourse ? courseRatings[primaryCourse.id] : undefined,
      ),
    [primaryCourse, students, courseRatings],
  );

  const [viewTab, setViewTab] = useState<'ratings' | 'quizzes'>('ratings');

  const engagementStats = useMemo(() => {
    const total = students.length;
    const avgConsistency =
      total > 0
        ? Math.round(students.reduce((sum, s) => sum + s.consistencyScore, 0) / total)
        : 0;
    const avgQuiz =
      total > 0
        ? Math.round(
            students.reduce((sum, s) => sum + getStudentCourseScore(s, primaryCourseId), 0) /
              total,
          )
        : 0;
    const certifiedCount = students.filter((s) => s.certificateStatus === 'issued').length;
    const pendingCertCount = students.filter(
      (s) => s.certificateStatus === 'pending_approval' || s.projectedCertWindow === '1-2_weeks',
    ).length;
    const needSupport = students.filter((s) => isStudentFallingBehind(s, primaryCourseId));

    return {
      avgConsistency,
      avgQuiz,
      certifiedCount,
      pendingCertCount,
      needSupport,
    };
  }, [primaryCourseId, students]);

  const chapterRows = useMemo(() => {
    if (!primaryCourse) return [];
    return primaryCourse.lessons.map((lesson) => {
      const chNo = Number(lesson.no);
      const completedBy = students.filter((s) =>
        s.completedLessons[primaryCourseId]?.includes(chNo),
      ).length;
      const completionPct =
        students.length > 0 ? Math.round((completedBy / students.length) * 100) : 0;

      const scored = students.filter((s) => typeof s.chapterScores[chNo] === 'number');
      const avgQuiz =
        scored.length > 0
          ? Math.round(scored.reduce((sum, s) => sum + (s.chapterScores[chNo] ?? 0), 0) / scored.length)
          : null;

      const chRating = chapterRatings[primaryCourseId]?.[chNo];
      const avgRating =
        chRating?.averageRating ??
        lesson.ratingSummary?.averageRating ??
        quality?.ratingSummary.averageRating ??
        0;
      const count = chRating?.totalRatings ?? lesson.ratingSummary?.totalRatings ?? 0;

      return {
        chapter: chNo,
        title: lesson.title,
        completionPct,
        completedBy,
        avgQuiz,
        count,
        average: avgRating,
      };
    });
  }, [primaryCourse, primaryCourseId, quality?.ratingSummary.averageRating, students, chapterRatings]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
      <AdminPageHeader
        eyebrow="Tutor console · Engagement &amp; ratings"
        title={
          <>
            Lesson <span className="text-[#C81E2B]">ratings</span>, engagement &amp; certification
          </>
        }
        description="Review learner feedback, chapter-level ratings, quiz outcomes, and certification progress across your assigned courses."
      />

      {/* Top KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Course rating"
          value={quality ? `${quality.ratingSummary.averageRating.toFixed(1)} ★` : '—'}
          subtext={
            quality
              ? `${quality.ratingSummary.totalRatings} ratings · ${quality.viewsCount} total views`
              : 'No ratings available'
          }
          tone="emerald"
          icon={<Star className="h-4 w-4" strokeWidth={1.5} />}
        />
        <MetricTile
          label="Learner consistency"
          value={`${engagementStats.avgConsistency}%`}
          subtext="Average weekly study consistency"
          icon={<TrendingUp className="h-4 w-4" strokeWidth={1.5} />}
        />
        <MetricTile
          label="Assessment average"
          value={`${engagementStats.avgQuiz}%`}
          subtext="Across assigned course quizzes"
          icon={<BarChart3 className="h-4 w-4" strokeWidth={1.5} />}
        />
        <MetricTile
          label="Certification progress"
          value={`${engagementStats.certifiedCount} issued`}
          subtext={`${engagementStats.pendingCertCount} nearing completion`}
          tone="emerald"
          icon={<Award className="h-4 w-4" strokeWidth={1.5} />}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Interactive Chapter Ratings & Quiz Results Table */}
        <Card className="lg:col-span-7 overflow-hidden">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/80 px-5 sm:px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-[#14161A]">
                {viewTab === 'ratings'
                  ? 'Chapter-wise ratings & completion'
                  : 'Chapter-wise quiz & assessment results'}
              </h2>
              <p className="mt-0.5 text-xs text-[#687080]">
                {primaryCourse ? primaryCourse.title : 'Assigned course'}
              </p>
            </div>
            <Tabs
              value={viewTab}
              onValueChange={(v) => setViewTab(v as 'ratings' | 'quizzes')}
              className="sm:w-64"
            >
              <TabsList>
                <TabsTrigger value="ratings">Ratings</TabsTrigger>
                <TabsTrigger value="quizzes">Quiz results</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {chapterRows.length === 0 ? (
            <p className="p-6 text-xs text-[#687080]">
              No rating data available for the assigned course yet.
            </p>
          ) : (
            <Table aria-label="Chapter ratings and quiz performance">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Chapter</TableHead>
                  <TableHead className="w-36">Completion</TableHead>
                  <TableHead className="text-right">
                    {viewTab === 'ratings' ? 'Rating' : 'Avg quiz score'}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {chapterRows.map((row) => (
                  <TableRow key={row.chapter}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-[#C81E2B]">
                          0{row.chapter}
                        </span>
                        <span className="text-xs font-medium text-[#14161A] truncate max-w-[260px]">
                          {row.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#687080] mt-0.5">
                        {row.completedBy}/{students.length} completed · {row.count} ratings
                      </p>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <ProgressMeter value={row.completionPct} className="flex-1" />
                        <span className="w-8 text-right font-mono text-xs tabular-nums">
                          {row.completionPct}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {viewTab === 'ratings' ? (
                        <Badge variant="default" className="font-mono">
                          <Star
                            className="h-3 w-3 text-amber-500 fill-amber-500"
                            strokeWidth={1.5}
                          />
                          {row.average > 0 ? row.average.toFixed(1) : '—'}
                        </Badge>
                      ) : (
                        <Badge
                          variant={
                            row.avgQuiz === null
                              ? 'neutral'
                              : row.avgQuiz >= 80
                              ? 'success'
                              : 'danger'
                          }
                          className="font-mono"
                        >
                          {row.avgQuiz !== null ? `${row.avgQuiz}%` : '—'}
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        {/* Right Column: Star Breakdown + Support Queue */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#14161A]">Star rating breakdown</h2>
              <MessageSquare className="h-4 w-4 text-[#687080]" strokeWidth={1.5} />
            </div>

            {!quality ? (
              <p className="mt-4 text-xs text-[#687080]">No course rating summary available.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = quality.ratingSummary.starDistribution[star];
                  const pct =
                    quality.ratingSummary.totalRatings > 0
                      ? Math.round((count / quality.ratingSummary.totalRatings) * 100)
                      : 0;
                  return (
                    <div key={star} className="flex items-center gap-3 text-xs">
                      <span className="w-10 font-mono text-[#14161A] shrink-0">{star} ★</span>
                      <div className="flex-1">
                        <ProgressMeter value={pct} />
                      </div>
                      <span className="w-14 text-right font-mono text-[#687080] tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#14161A]">
                Students needing additional support
              </h2>
              <Users className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.5} />
            </div>

            {engagementStats.needSupport.length === 0 ? (
              <p className="mt-3 text-xs text-[#687080]">No students currently flagged.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {engagementStats.needSupport.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-rose-200/70 bg-rose-50/40 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#14161A] truncate">{s.name}</p>
                      <p className="text-[11px] text-[#687080]">
                        {getStudentCourseProgress(s, primaryCourseId)}% progress ·{' '}
                        {s.consistencyScore}% consistency
                      </p>
                    </div>
                    <Link
                      href={`/tutor/students?student=${s.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B] shrink-0"
                    >
                      <span>Support</span>
                      <ArrowUpRight className="h-3 w-3" strokeWidth={1.5} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
