'use client';

import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  ClipboardCheck,
  Download,
  Eye,
  Layers,
  Play,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdminPageHeader, MetricTile, ProgressMeter } from '../../components/AdminUi';
import { downloadCsv } from '../../lib/csv-export';
import { catalogCourses, courses } from '../../lib/data';
import { useManagerStore } from '../../lib/manager-store';
import { getLiveCourseQualitySummary } from '../../lib/talent-scoring';
import { unit1Quizzes } from '../../lib/unit1-quizzes';

type CompetencyCluster = {
  id: string;
  label: string;
  chapters: number[];
  notes: string;
};

const COMPETENCY_CLUSTERS: CompetencyCluster[] = [
  {
    id: 'foundations',
    label: 'Foundations & GD&T Symbology',
    chapters: [1, 2],
    notes: 'Design intent, 14 geometric symbols, five families, and reference temperature.',
  },
  {
    id: 'datums',
    label: 'Datums & 3-2-1 Reference Frames',
    chapters: [3],
    notes: 'Datum precedence, degrees of freedom, and datum target identification.',
  },
  {
    id: 'form-orientation',
    label: 'Form & Orientation Tolerances',
    chapters: [4, 5],
    notes: 'Flatness/cylindricity vs angularity, parallelism, and perpendicularity zones.',
  },
  {
    id: 'location-modifiers',
    label: 'Location & Material Condition Modifiers',
    chapters: [6, 7],
    notes: 'True position zones, MMC/LMC bonus tolerance calculations, and datum shift.',
  },
  {
    id: 'runout',
    label: 'Runout Controls (Circular & Total)',
    chapters: [8],
    notes: 'Coaxial cylindrical feature evaluation relative to datum axis.',
  },
];

export default function CourseAnalyticsPage() {
  const { students, policies, courseRatings, chapterRatings, recordExport } = useManagerStore();
  const [notice, setNotice] = useState<string | null>(null);
  const [, setRatingRefreshTick] = useState(0);

  useEffect(() => {
    const syncRatings = () => setRatingRefreshTick((n) => n + 1);
    window.addEventListener('storage', syncRatings);
    window.addEventListener('focus', syncRatings);
    return () => {
      window.removeEventListener('storage', syncRatings);
      window.removeEventListener('focus', syncRatings);
    };
  }, []);

  const activeCourse = courses[0];
  const qualitySummary = useMemo(
    () => getLiveCourseQualitySummary(activeCourse, students, courseRatings[activeCourse.id]),
    [activeCourse, students, courseRatings],
  );
  const releasedChapters = activeCourse.lessons.filter((l) => l.state !== 'locked');
  const totalQuestions = unit1Quizzes.reduce((sum, ch) => sum + ch.questions.length, 0);
  const totalCatalogChapters = catalogCourses.reduce((sum, c) => sum + c.lessons.length, 0);

  const chapterRows = useMemo(() => {
    const totalStudents = students.length;
    return activeCourse.lessons.map((lesson, idx) => {
      const chNum = idx + 1;
      const quizMeta = unit1Quizzes.find((q) => q.chapter === chNum);
      const completedCount = students.filter((s) =>
        (s.completedLessons['gdt-fundamentals'] ?? []).includes(chNum),
      ).length;
      const completionPct = totalStudents > 0 ? Math.round((completedCount / totalStudents) * 100) : 0;

      const prevCompletedCount =
        idx === 0
          ? completedCount
          : students.filter((s) => (s.completedLessons['gdt-fundamentals'] ?? []).includes(idx)).length;
      const dropOffCount = idx === 0 || lesson.state === 'locked' ? 0 : Math.max(0, prevCompletedCount - completedCount);

      const scores = students
        .map((s) => s.chapterScores[chNum])
        .filter((v): v is number => typeof v === 'number' && v > 0);
      const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
      const passedCount = scores.filter((sc) => sc >= policies.passPercentage).length;
      const passRate = scores.length > 0 ? Math.round((passedCount / scores.length) * 100) : null;

      const chRating = chapterRatings[activeCourse.id]?.[chNum];
      return {
        chNum,
        no: lesson.no,
        title: lesson.title,
        shortTitle: quizMeta?.shortTitle ?? lesson.title,
        topicFocus: quizMeta?.topicFocus ?? lesson.summary,
        duration: lesson.duration,
        locked: lesson.state === 'locked',
        hasVideo: Boolean(lesson.videoUrl),
        viewsEst: lesson.state === 'locked' ? 0 : Math.max(completedCount * 8 + 12, 18),
        avgRating: chRating?.averageRating ?? lesson.ratingSummary?.averageRating ?? null,
        totalRatings: chRating?.totalRatings ?? lesson.ratingSummary?.totalRatings ?? 0,
        completedCount,
        completionPct,
        dropOffCount,
        attemptedCount: scores.length,
        avgScore,
        passedCount,
        passRate,
        questionCount: quizMeta?.questions.length ?? 5,
      };
    });
  }, [activeCourse.lessons, students, policies.passPercentage]);

  const summaryStats = useMemo(() => {
    const gradedRows = chapterRows.filter((r) => r.avgScore !== null && !r.locked);
    const totalInstances = gradedRows.reduce((s, r) => s + r.attemptedCount, 0);
    const totalPassed = gradedRows.reduce((s, r) => s + r.passedCount, 0);
    const overallPassRate = totalInstances > 0 ? Math.round((totalPassed / totalInstances) * 100) : 0;

    const weakestChapter =
      gradedRows.length > 0
        ? [...gradedRows].sort((a, b) => (a.avgScore ?? 100) - (b.avgScore ?? 100))[0]
        : null;

    return {
      totalInstances,
      overallPassRate,
      weakestChapter,
    };
  }, [chapterRows]);

  const clusterMetrics = useMemo(() => {
    return COMPETENCY_CLUSTERS.map((cluster) => {
      const relevantScores: number[] = [];
      for (const s of students) {
        for (const ch of cluster.chapters) {
          const val = s.chapterScores[ch];
          if (typeof val === 'number' && val > 0) relevantScores.push(val);
        }
      }
      const avg =
        relevantScores.length > 0
          ? Math.round(relevantScores.reduce((a, b) => a + b, 0) / relevantScores.length)
          : 0;
      const passCount = relevantScores.filter((v) => v >= policies.passPercentage).length;
      return {
        ...cluster,
        avgScore: avg,
        sampleCount: relevantScores.length,
        passRate: relevantScores.length > 0 ? Math.round((passCount / relevantScores.length) * 100) : 0,
      };
    });
  }, [students, policies.passPercentage]);

  const handleExportChapterAnalytics = () => {
    const headers = [
      'Chapter No',
      'Chapter Title',
      'Duration',
      'Status',
      'Learners Completed',
      'Completion Rate (%)',
      'Step Drop-off',
      'Avg Quiz Score (%)',
      'Pass Rate (%)',
      'Quiz Questions',
    ];
    const rows = chapterRows.map((r) => [
      r.no,
      r.title,
      r.duration,
      r.locked ? 'Pending Release' : 'Published',
      `${r.completedCount}/${students.length}`,
      r.completionPct,
      r.dropOffCount,
      r.avgScore ?? '',
      r.passRate ?? '',
      r.questionCount,
    ]);
    downloadCsv('acqe-unit1-chapter-analytics.csv', headers, rows);
    recordExport('Unit 1 Chapter Analytics Matrix', rows.length);
    setNotice(`Exported ${rows.length} chapter telemetry rows to CSV.`);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6 sm:space-y-8">
      <AdminPageHeader
        eyebrow="Admin console · Course quality"
        title="Course Quality Matrix & Assessment Health"
        description="Track total lesson views, completions vs paused drop-offs, live 5-star learner feedback, and ASME Y14.5 chapter pass rates."
        notice={notice}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportChapterAnalytics}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-[#14161A] transition-colors hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-[#6B7280]" strokeWidth={1.5} />
              Export Matrix (.csv)
            </button>
            <Link
              href="/courses/gdt-fundamentals/quizzes"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
            >
              <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
              Inspect Quiz Bank ({totalQuestions} Qs)
            </Link>
          </>
        }
      />

      {/* ── Course Quality Matrix (Views, Completion vs Drop-off, Live 5★ Ratings) ── */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-200/90 bg-white p-5 space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-slate-200/70 pb-3">
            <div>
              <span className="font-mono text-xs font-medium text-[#C81E2B]">Engagement &amp; retention</span>
              <h2 className="mt-0.5 text-base font-semibold text-[#14161A]">
                Most Viewed &amp; Completion Split
              </h2>
            </div>
            <Eye className="h-4 w-4 text-[#687080] shrink-0" strokeWidth={1.5} />
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs tabular-nums">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-[#6B7280]">Total views</span>
              <p className="mt-1 text-lg font-semibold text-[#14161A]">
                {qualitySummary.viewsCount}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
              <span className="text-emerald-800">Completed</span>
              <p className="mt-1 text-lg font-semibold text-emerald-700">
                {qualitySummary.completedCount}
              </p>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
              <span className="text-[#C81E2B]">Paused/Drop</span>
              <p className="mt-1 text-lg font-semibold text-[#C81E2B]">
                {qualitySummary.pausedOrDroppedCount}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-[#4E5563]">Cohort completion progress</span>
              <span className="font-mono font-semibold text-[#14161A]">
                {qualitySummary.completionRatePct}%
              </span>
            </div>
            <ProgressMeter value={qualitySummary.completionRatePct} label="Course completion" />
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200/90 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200/70 pb-3">
            <div>
              <span className="font-mono text-xs font-medium text-[#C81E2B]">Most liked feedback</span>
              <h2 className="mt-0.5 text-base font-semibold text-[#14161A]">
                Star Rating Distribution (5★–1★)
              </h2>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 tabular-nums">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" strokeWidth={1.5} />
              <span>{qualitySummary.ratingSummary.averageRating.toFixed(2)} avg</span>
              <span className="text-amber-700/70">· {qualitySummary.ratingSummary.totalRatings} ratings</span>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 sm:gap-x-6 text-xs tabular-nums">
            {([5, 4, 3, 2, 1] as const).map((star) => {
              const count = qualitySummary.ratingSummary.starDistribution[star];
              const pct =
                qualitySummary.ratingSummary.totalRatings > 0
                  ? Math.round((count / qualitySummary.ratingSummary.totalRatings) * 100)
                  : 0;
              return (
                <div key={star} className="flex items-center gap-2.5">
                  <span className="w-7 font-mono font-semibold text-[#14161A]">{star}★</span>
                  <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        star >= 4 ? 'bg-amber-400' : star === 3 ? 'bg-slate-400' : 'bg-[#C81E2B]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-16 text-right font-mono text-[#6B7280]">
                    {count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 4 Summary Metrics ── */}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
        <MetricTile
          label="Active Pilot Track"
          value={activeCourse.courseCode}
          subtext={`${releasedChapters.length} of ${activeCourse.lessons.length} chapters live · ${activeCourse.totalDuration}`}
          icon={<BookOpen className="h-4 w-4" />}
        />
        <MetricTile
          label="Chapter Quiz Pass Rate"
          value={`${summaryStats.overallPassRate}%`}
          subtext={`Across ${summaryStats.totalInstances} graded chapter attempts`}
          icon={<ClipboardCheck className="h-4 w-4 text-emerald-600" />}
          tone="emerald"
        />
        <MetricTile
          label="Lowest Avg Topic"
          value={
            summaryStats.weakestChapter
              ? `Ch ${summaryStats.weakestChapter.no} · ${summaryStats.weakestChapter.avgScore}%`
              : '—'
          }
          subtext={
            summaryStats.weakestChapter
              ? `${summaryStats.weakestChapter.shortTitle} · Needs reinforcement`
              : 'No graded quizzes yet'
          }
          icon={<AlertCircle className="h-4 w-4 text-[#C81E2B]" />}
          tone="crimson"
        />
        <MetricTile
          label="Catalogue Pipeline"
          value={`${catalogCourses.length} Tracks`}
          subtext={`1 active pilot · ${catalogCourses.length - 1} upcoming (${totalCatalogChapters} chapters)`}
          icon={<Layers className="h-4 w-4 text-[#4E5563]" strokeWidth={1.5} />}
          tone="default"
        />
      </div>

      {/* ── Unit 1 Chapter-by-Chapter Telemetry Table ── */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 sm:px-6 py-4">
          <div>
            <span className="text-xs font-medium text-[#C81E2B]">
              Unit 1 · Chapter diagnostics (Ch 01 to 09)
            </span>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#14161A]">
              {activeCourse.title}
            </h2>
          </div>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-[#4E5563] tabular-nums">
            Qualifying rule: {policies.passPercentage}% pass
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-[#6B7280]">
                <th className="py-3 pl-6 pr-3">Ch</th>
                <th className="py-3 px-3">Lesson &amp; Topic Focus</th>
                <th className="py-3 px-3 text-right">Views</th>
                <th className="py-3 px-3 text-right">Rating</th>
                <th className="py-3 px-3 w-40">Completion</th>
                <th className="py-3 px-3 text-right">Drop-off</th>
                <th className="py-3 px-3 text-right">Quiz Avg</th>
                <th className="py-3 pl-3 pr-6 text-right">Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {chapterRows.map((row) => {
                const belowRule = row.avgScore !== null && row.avgScore < policies.passPercentage;
                return (
                  <tr key={row.no} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 pl-6 pr-3 font-mono font-semibold text-[#6B7280] align-top">
                      {row.no}
                    </td>
                    <td className="py-3.5 px-3 max-w-md">
                      <p className="font-semibold text-[#14161A]">{row.title}</p>
                      <p className="mt-0.5 text-[11.5px] text-[#4E5563] line-clamp-1">{row.topicFocus}</p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-[#4E5563] tabular-nums">
                      {row.locked ? '—' : row.viewsEst}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-[#14161A] tabular-nums whitespace-nowrap">
                      {row.avgRating !== null ? (
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" strokeWidth={1.5} />
                          {row.avgRating.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-[#6B7280]">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      {row.locked ? (
                        <span className="inline-flex rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-[#6B7280]">
                          Pending video
                        </span>
                      ) : (
                        <div>
                          <div className="flex justify-between text-[11px] font-medium mb-1 tabular-nums">
                            <span className="text-[#6B7280]">
                              {row.completedCount}/{students.length}
                            </span>
                            <span className="font-semibold text-[#14161A]">{row.completionPct}%</span>
                          </div>
                          <ProgressMeter value={row.completionPct} label={`Chapter ${row.no} completion`} />
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums text-[#4E5563] font-medium">
                      {row.dropOffCount > 0 ? `-${row.dropOffCount}` : '—'}
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      {row.avgScore !== null ? (
                        <span className={`font-semibold ${belowRule ? 'text-[#C81E2B]' : 'text-emerald-700'}`}>
                          {row.avgScore}%
                        </span>
                      ) : (
                        <span className="text-[#6B7280]">—</span>
                      )}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {row.hasVideo && (
                          <Link
                            href={`/courses/gdt-fundamentals/lesson/${row.no}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B]"
                            title={`Preview Chapter ${row.no} video`}
                          >
                            <Play className="h-3 w-3" /> Video
                          </Link>
                        )}
                        <Link
                          href={`/courses/gdt-fundamentals/quizzes?chapter=${row.chNum}`}
                          className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-[#4E5563] hover:border-[#C81E2B] hover:text-[#C81E2B]"
                        >
                          {row.questionCount} Qs
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Chapter Cards */}
        <div className="divide-y divide-slate-100 md:hidden">
          {chapterRows.map((row) => {
            const belowRule = row.avgScore !== null && row.avgScore < policies.passPercentage;
            return (
              <div key={row.no} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10.5px] font-bold text-slate-500">
                      CH {row.no} · {row.duration}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{row.title}</h3>
                  </div>
                  {row.avgScore !== null && (
                    <span
                      className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                        belowRule ? 'text-[#C81E2B]' : 'text-emerald-700'
                      }`}
                    >
                      {row.avgScore}%
                    </span>
                  )}
                </div>
                {!row.locked ? (
                  <ProgressMeter value={row.completionPct} label={`Chapter ${row.no} completion`} />
                ) : (
                  <p className="text-xs font-medium text-slate-500">Video pending release</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Competency Families + Active Rubric Policy ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Competency Mastery Clusters */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
          <div className="border-b border-slate-200/70 pb-4">
            <span className="font-mono text-xs font-medium text-[#C81E2B]">
              Topic mastery
            </span>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#14161A]">
              Performance by GD&amp;T Competency Family
            </h2>
          </div>

          <div className="mt-4 space-y-3.5">
            {clusterMetrics.map((cluster) => {
              const belowRule = cluster.avgScore > 0 && cluster.avgScore < policies.passPercentage;
              return (
                <div key={cluster.id} className="rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#14161A]">{cluster.label}</p>
                      <p className="text-xs text-[#4E5563]">{cluster.notes}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <span
                        className={`font-mono text-base font-semibold tabular-nums ${
                          belowRule ? 'text-[#C81E2B]' : 'text-[#16A34A]'
                        }`}
                      >
                        {cluster.avgScore}%
                      </span>
                      <p className="text-[11px] font-medium text-[#687080]">
                        {cluster.passRate}% pass ({cluster.sampleCount} attempts)
                      </p>
                    </div>
                  </div>
                  <div className="mt-3">
                    <ProgressMeter value={cluster.avgScore} label={cluster.label} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Active Rubric Configuration Snapshot */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 border-b border-slate-200/70 pb-4">
              <div>
                <span className="font-mono text-xs font-medium text-[#C81E2B]">
                  Governance baseline
                </span>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#14161A]">
                  Active Assessment Rubric
                </h2>
              </div>
              <SlidersHorizontal className="h-4 w-4 text-[#687080] shrink-0" strokeWidth={1.5} />
            </div>

            <dl className="mt-4 divide-y divide-slate-200/70 text-xs">
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#4E5563]">Governing Standard</dt>
                <dd className="font-semibold text-[#14161A]">{policies.standardBaseline}</dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#4E5563]">Qualifying Pass Threshold</dt>
                <dd className="font-mono font-semibold text-[#16A34A] tabular-nums">{policies.passPercentage}%</dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#4E5563]">Max Quiz Attempts</dt>
                <dd className="font-semibold text-[#14161A] tabular-nums">
                  {policies.maxQuizAttempts === 0 ? 'Unlimited' : `${policies.maxQuizAttempts} attempts`}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#4E5563]">Sequential Lesson Unlock</dt>
                <dd className="font-semibold text-[#14161A]">
                  {policies.sequentialUnlock ? 'Enforced' : 'Open Navigation'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#4E5563]">Practical Rubric Gate</dt>
                <dd className="font-semibold text-[#14161A]">
                  {policies.practicalRequired ? 'Required for Certificate' : 'Theory Only'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#4E5563]">Unit 01 Question Bank</dt>
                <dd className="font-semibold text-[#14161A] tabular-nums">
                  {totalQuestions} verified questions (9 chapters)
                </dd>
              </div>
            </dl>
          </div>

          <Link
            href="/manager/reports#policies"
            className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200/90 bg-[#F5F6F8] px-4 text-xs font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B] transition-colors"
          >
            Configure Policy in Reports &amp; Audits <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
        </section>
      </div>

      {/* ── Full 5-Track ACQE Curriculum Pipeline ── */}
      <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 px-5 sm:px-6 py-4">
          <div>
            <span className="font-mono text-xs font-medium text-[#C81E2B]">
              Course pipeline
            </span>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#14161A]">
              All 5 Training Tracks ({catalogCourses.length} Units · {totalCatalogChapters} Chapters)
            </h2>
          </div>
          <Link href="/#tracks" className="text-xs font-medium text-[#4E5563] hover:text-[#C81E2B]">
            View Public Catalogue →
          </Link>
        </div>

        <div className="divide-y divide-slate-200/70 lg:hidden">
          {catalogCourses.map((course) => {
            const isLive = course.status === 'active';
            const enrolledCount = students.filter((s) => s.enrolledCourses.includes(course.id)).length;
            return (
              <article key={course.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-medium text-[#687080]">{course.courseCode}</p>
                    <h3 className="mt-1 break-words text-sm font-semibold text-[#14161A]">
                      {course.title}
                    </h3>
                    <p className="mt-0.5 break-words text-xs leading-relaxed text-[#4E5563]">
                      {course.description}
                    </p>
                  </div>
                  {isLive ? (
                    <span className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                      Active Pilot
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-md border border-slate-200 bg-[#F0F2F5] px-2 py-0.5 text-[10px] font-medium text-[#4E5563]">
                      In Production
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#687080]">Category</p>
                    <p className="break-words font-medium text-[#14161A]">{course.category}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#687080]">Chapters</p>
                    <p className="font-mono font-semibold text-[#14161A] tabular-nums">
                      {course.lessons.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#687080]">Runtime</p>
                    <p className="font-mono text-[#4E5563] tabular-nums">{course.totalDuration}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#687080]">Cohort</p>
                    <p className="font-medium text-[#14161A] tabular-nums">
                      {isLive ? `${enrolledCount} enrolled` : 'Pre-launch'}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/courses/${course.id}`}
                  className="inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-[11px] font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B] transition-colors"
                >
                  Inspect syllabus <ArrowUpRight className="h-3 w-3" strokeWidth={1.5} />
                </Link>
              </article>
            );
          })}
        </div>

        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/90 bg-[#F5F6F8] text-[11px] font-medium text-[#687080]">
                <th className="py-3 pl-6 pr-3">Code</th>
                <th className="py-3 px-3">Course Track</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Chapters</th>
                <th className="py-3 px-3 text-right">Runtime</th>
                <th className="py-3 px-3 text-right">Cohort</th>
                <th className="py-3 pl-3 pr-6 text-right">Syllabus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {catalogCourses.map((course) => {
                const isLive = course.status === 'active';
                const enrolledCount = students.filter((s) => s.enrolledCourses.includes(course.id)).length;
                return (
                  <tr key={course.id} className="hover:bg-[#F5F6F8]/80 transition-colors">
                    <td className="py-3.5 pl-6 pr-3 font-mono font-medium text-[#4E5563] whitespace-nowrap">
                      {course.courseCode}
                    </td>
                    <td className="py-3.5 px-3 max-w-sm">
                      <p className="font-semibold text-[#14161A]">{course.title}</p>
                      <p className="mt-0.5 text-[11.5px] text-[#4E5563] line-clamp-1">{course.description}</p>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-[#4E5563] whitespace-nowrap">
                      {course.category}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {isLive ? (
                        <span className="inline-flex rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                          Active Pilot
                        </span>
                      ) : (
                        <span className="inline-flex rounded-md border border-slate-200 bg-[#F0F2F5] px-2 py-0.5 text-[11px] font-medium text-[#4E5563]">
                          In Production
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold text-[#14161A] tabular-nums">
                      {course.lessons.length}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-[#4E5563] tabular-nums whitespace-nowrap">
                      {course.totalDuration}
                    </td>
                    <td className="py-3.5 px-3 text-right font-medium text-[#14161A] tabular-nums whitespace-nowrap">
                      {isLive ? `${enrolledCount} enrolled` : 'Pre-launch'}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                      <Link
                        href={`/courses/${course.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-[11px] font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B] transition-colors"
                      >
                        Inspect <ArrowUpRight className="h-3 w-3" strokeWidth={1.5} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

