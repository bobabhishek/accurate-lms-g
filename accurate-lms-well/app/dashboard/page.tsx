'use client';

import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock3,
  ClipboardCheck,
  GraduationCap,
  Lock,
  Play,
  ShieldCheck,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import DashboardShell from '../components/DashboardShell';
import LeaderboardCard, { useCohortLeaderboard } from '../components/LeaderboardCard';
import { useAuth } from '../lib/auth-context';
import {
  courses,
  demoLearner,
  studentFeaturedTracks,
} from '../lib/data';
import { useLearnerProgress } from '../lib/learner-progress';
import { useLmsStore } from '../lib/lms-store';
import {
  UNIT1_GATE_EXAMS,
  getGateExamAfterChapter,
} from '../lib/unit1-quizzes';

function progressColour(pct: number) {
  if (pct >= 75) return '#16A34A';
  if (pct >= 40) return '#14161A';
  return '#C81E2B';
}

function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div className={`h-2 w-full rounded-full bg-[#F0F2F5] overflow-hidden ${className}`}>
      <div
        className="h-full rounded-full transition-[width] duration-300 ease-out"
        style={{ width: `${value}%`, backgroundColor: progressColour(value) }}
      />
    </div>
  );
}

export default function LearnerDashboard() {
  const { user, role } = useAuth();
  const { students: liveStudents } = useLmsStore();
  const matchedStudent = user
    ? liveStudents.find(
        (s) =>
          s.id === user.studentId ||
          s.id === user.id ||
          s.email.toLowerCase() === user.email.toLowerCase(),
      )
    : undefined;
  const student = matchedStudent ?? (user
    ? {
        ...demoLearner,
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.title,
        completedLessons: {},
        quizScores: {},
        overallProgress: 0,
        certificateStatus: 'In Progress' as const,
        certificateId: undefined,
      }
    : demoLearner);
  const gdtCourse = courses[0];

  const {
    passPercentage,
    isChapterCompleted,
    isChapterUnlocked,
    getCompletedChapterCount,
    isGatePassed,
  } = useLearnerProgress();

  const { currentUserEntry } = useCohortLeaderboard();

  const completedChapterCount = getCompletedChapterCount('gdt-fundamentals');
  const totalGdtChapters = gdtCourse.lessons.length;
  const liveProgressPct =
    totalGdtChapters > 0
      ? Math.round((completedChapterCount / totalGdtChapters) * 100)
      : 0;

  const scoreValues = Object.values(student.scores);
  const avgScore =
    scoreValues.length > 0
      ? Math.round(scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length)
      : 0;

  const gatesClearedCount = UNIT1_GATE_EXAMS.filter((g) =>
    isGatePassed('gdt-fundamentals', g.id),
  ).length;

  const nextIncompleteChapter = gdtCourse.lessons.find((lesson) => {
    const chNum = Number(lesson.no);
    return !isChapterCompleted('gdt-fundamentals', chNum);
  });

  const blockingGate = (() => {
    for (const exam of UNIT1_GATE_EXAMS) {
      const triggerCompleted = isChapterCompleted('gdt-fundamentals', exam.afterChapter);
      const cleared = isGatePassed('gdt-fundamentals', exam.id);
      if (triggerCompleted && !cleared) {
        return exam;
      }
    }
    return null;
  })();

  const nextPlayableLesson =
    nextIncompleteChapter && nextIncompleteChapter.videoUrl
      ? nextIncompleteChapter
      : gdtCourse.lessons.find((lesson) => {
          const chNum = Number(lesson.no);
          return Boolean(lesson.videoUrl) && isChapterUnlocked('gdt-fundamentals', chNum, role);
        }) ?? gdtCourse.lessons[0];

  const upcomingTrackCount = studentFeaturedTracks.filter(
    (c) => c.status === 'coming-soon',
  ).length;

  return (
    <DashboardShell role="learner">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-8">
        {/* Learner Hero Header + Standing Card */}
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#18181B] p-6 sm:p-7 text-white shadow-[0_12px_32px_rgba(24,24,27,0.14)]">
          <div
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.12) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 space-y-2.5">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FFF1F3]">
                <span className="h-2 w-2 rounded-full bg-[#C8102E]" aria-hidden="true" />
                Learner portal · My learning
              </span>
              <h1 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.02em] text-white leading-tight">
                Welcome back, {student.name}
              </h1>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  href={`/courses/gdt-fundamentals/lesson/${nextPlayableLesson.no}/`}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C8102E] px-4 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(200,16,46,0.35)] transition-colors hover:bg-[#A50D26]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Continue Ch {nextPlayableLesson.no}</span>
                </Link>
                <Link
                  href="/courses/gdt-fundamentals/batch-qa/"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#27272A] px-4 text-xs font-medium text-white transition-colors hover:border-[#C8102E] hover:bg-white/10"
                >
                  <Lock className="h-3.5 w-3.5 text-[#FFF1F3]" />
                  <span>Private Batch Q&amp;A</span>
                </Link>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-xl border border-white/10 bg-[#27272A] px-4 py-3.5 shrink-0 shadow-xs">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#18181B] text-xs font-semibold text-white">
                {student.avatar}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white tabular-nums">
                  {currentUserEntry
                    ? `Rank #${currentUserEntry.rank} · ${currentUserEntry.points} pts`
                    : `${completedChapterCount} of ${totalGdtChapters} chapters`}
                </p>
                <p className="text-xs text-zinc-400 tabular-nums">
                  {completedChapterCount} of {totalGdtChapters} chapters · {gatesClearedCount}/
                  {UNIT1_GATE_EXAMS.length} milestone assessments
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4 KPI Cards */}
        <section aria-label="Learner progress" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {[
            {
              label: 'Curriculum units',
              value: String(studentFeaturedTracks.length),
              sub: `1 active · ${upcomingTrackCount} planned tracks`,
              tone: 'default' as const,
              icon: <BookOpen className="h-4 w-4" strokeWidth={1.5} />,
            },
            {
              label: 'Unit 1 progress',
              value: `${liveProgressPct}%`,
              sub: `${completedChapterCount} of ${totalGdtChapters} chapters watched`,
              tone: 'default' as const,
              icon: <TrendingUp className="h-4 w-4" strokeWidth={1.5} />,
            },
            {
              label: 'Assessment average',
              value: `${avgScore}%`,
              sub: `${passPercentage}% Gate-Pass target`,
              tone: avgScore >= passPercentage ? ('emerald' as const) : ('default' as const),
              icon: <Award className="h-4 w-4" strokeWidth={1.5} />,
            },
            {
              label: 'Cohort standing',
              value: currentUserEntry ? `#${currentUserEntry.rank}` : '--',
              sub: currentUserEntry
                ? `${currentUserEntry.points} points · ${gatesClearedCount}/3 gates`
                : `${gatesClearedCount}/3 gates cleared`,
              tone: 'crimson' as const,
              icon: <Trophy className="h-4 w-4" strokeWidth={1.5} />,
            },
          ].map((stat) => (
            <article
              key={stat.label}
              className="min-h-[112px] rounded-xl border border-[#E4E0E2] bg-white p-4 sm:p-5 shadow-[0_2px_8px_rgba(24,24,27,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-[0_10px_24px_rgba(24,24,27,0.08)] flex flex-col justify-between gap-3"
            >
              <header className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#687080]">{stat.label}</span>
                <span className="text-[#687080]">{stat.icon}</span>
              </header>
              <div>
                <p
                  className={`text-2xl sm:text-[28px] font-semibold tracking-[-0.01em] leading-none tabular-nums ${
                    stat.tone === 'emerald'
                      ? 'text-[#16A34A]'
                      : stat.tone === 'crimson'
                      ? 'text-[#C81E2B]'
                      : 'text-[#14161A]'
                  }`}
                >
                  {stat.value}
                </p>
                <p className="mt-1.5 text-xs text-[#687080] tabular-nums">{stat.sub}</p>
              </div>
            </article>
          ))}
        </section>

        {/* Multi-Unit Learning Tracks (Units 1-3) */}
        <section id="tracks" className="scroll-mt-20 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="font-mono text-xs font-medium text-[#C81E2B]">Training pathway</span>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#14161A]">
                Units 1 to 3 curriculum
              </h2>
            </div>
            <Link
              href="/#tracks"
              className="text-xs font-medium text-[#C81E2B] hover:underline inline-flex items-center gap-1 w-fit"
            >
              Browse full catalog <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
            {studentFeaturedTracks.map((course, idx) => {
              const isActiveTrack = course.status === 'active';
              const unitLabel = course.units[0]?.unitLabel ?? `Unit ${idx + 1}`;
              const unitCompleted = isActiveTrack ? completedChapterCount : 0;
              const unitPct = isActiveTrack ? liveProgressPct : 0;

              let activeCtaHref = `/courses/${course.id}`;
              let activeCtaLabel = 'Open syllabus';
              if (isActiveTrack) {
                if (blockingGate) {
                  activeCtaHref = `/courses/gdt-fundamentals/quizzes/?gate=${blockingGate.id}`;
                  activeCtaLabel = `Take Gate ${blockingGate.number} Exam`;
                } else if (nextPlayableLesson) {
                  activeCtaHref = `/courses/gdt-fundamentals/lesson/${nextPlayableLesson.no}`;
                  activeCtaLabel = `Resume Ch ${nextPlayableLesson.no}`;
                }
              }

              return (
                <article
                  key={course.id}
                  className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition-colors ${
                    isActiveTrack
                      ? 'border-[#C81E2B]/40 hover:border-[#C81E2B]/70'
                      : 'border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#C81E2B]">
                        {unitLabel} · {course.categoryLabel}
                      </span>
                      {isActiveTrack ? (
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            unitPct >= 90
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-rose-200 bg-rose-50 text-[#C81E2B]'
                          }`}
                        >
                          {unitPct >= 90 ? 'Near completion' : 'Active cohort'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-medium text-[#687080]">
                          <Lock className="h-3 w-3" strokeWidth={1.5} />
                          Upcoming
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-lg font-semibold tracking-tight text-[#14161A] leading-snug">
                      {course.shortTitle}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#4E5563] line-clamp-2">
                      {course.description}
                    </p>

                    {isActiveTrack ? (
                      <div className="mt-4 rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-3.5">
                        <div className="flex items-center justify-between font-mono text-xs mb-2">
                          <span className="text-[#4E5563] tabular-nums">
                            {unitCompleted} of {course.lessons.length} chapters
                          </span>
                          <span
                            className="font-semibold tabular-nums"
                            style={{ color: progressColour(unitPct) }}
                          >
                            {unitPct}%
                          </span>
                        </div>
                        <ProgressBar value={unitPct} />
                      </div>
                    ) : (
                      <div className="mt-4 rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-3.5 text-xs text-[#4E5563]">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#14161A]">Syllabus ready to preview</span>
                          <span className="font-mono text-[11px] text-[#687080] tabular-nums">
                            {course.courseCode}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#687080]">
                          Unlocks after Unit 1 GD&amp;T pilot completion.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 border-t border-slate-200/70 pt-4">
                    <div className="flex items-center justify-between font-mono text-[11px] text-[#687080] mb-3.5 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} /> {course.units.length}{' '}
                        {course.units.length === 1 ? 'unit' : 'units'} · {course.lessons.length} chs
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 className="h-3.5 w-3.5" strokeWidth={1.5} /> {course.totalDuration}
                      </span>
                    </div>

                    {isActiveTrack ? (
                      <div className="flex items-center gap-2">
                        <Link
                          href={activeCtaHref}
                          className="inline-flex h-9 flex-1 min-w-0 items-center justify-center gap-2 rounded-lg bg-[#14161A] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                        >
                          {blockingGate ? (
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                          ) : (
                            <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
                          )}
                          <span className="truncate">{activeCtaLabel}</span>
                        </Link>
                        <Link
                          href="/courses/gdt-fundamentals"
                          className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
                        >
                          Syllabus
                        </Link>
                      </div>
                    ) : (
                      <Link
                        href={`/courses/${course.id}`}
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-4 text-xs font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
                      >
                        <span>Preview syllabus</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Bottom Workspace: Leaderboard + Milestones + Recommended Next Step + Cert Pathway */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7 space-y-6">
            <LeaderboardCard compact />

            <div className="rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3.5">
                <div>
                  <span className="font-mono text-xs font-medium text-[#C81E2B]">Activity</span>
                  <h3 className="mt-0.5 text-lg font-semibold tracking-tight text-[#14161A]">
                    Recent milestones
                  </h3>
                </div>
                <span className="text-xs text-[#687080]">Latest records</span>
              </div>

              <div className="mt-4 divide-y divide-slate-200/70">
                {student.activity.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/90 bg-[#F5F6F8] text-[#4E5563]">
                      {item.icon === 'lesson' ? (
                        <CheckCircle2 className="h-4 w-4 text-[#16A34A]" strokeWidth={1.5} />
                      ) : item.icon === 'quiz' ? (
                        <ClipboardCheck className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.5} />
                      ) : (
                        <BookOpen className="h-4 w-4" strokeWidth={1.5} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#14161A]">{item.label}</p>
                      <p className="mt-0.5 text-xs text-[#687080]">{item.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Dynamic Up Next Card */}
            <article className="rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
              <span className="font-mono text-xs font-medium text-[#C81E2B]">
                {blockingGate ? 'Mandatory checkpoint' : 'Recommended next step'}
              </span>

              {blockingGate ? (
                <>
                  <h3 className="mt-1.5 text-base font-semibold tracking-tight text-[#14161A]">
                    {blockingGate.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4E5563]">
                    {blockingGate.subtitle} Pass with {passPercentage}% to unlock the next section and earn up to +75 leaderboard points.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono text-xs text-[#687080] tabular-nums">
                      15 questions · {passPercentage}% required
                    </span>
                    <Link
                      href={`/courses/gdt-fundamentals/quizzes/?gate=${blockingGate.id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#A81824]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Start Gate {blockingGate.number} Exam</span>
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="mt-1.5 text-base font-semibold tracking-tight text-[#14161A]">
                    Unit 1, Chapter {nextPlayableLesson.no}: {nextPlayableLesson.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4E5563]">
                    {nextPlayableLesson.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono text-xs text-[#687080] tabular-nums">
                      Duration: {nextPlayableLesson.duration}
                    </span>
                    <Link
                      href={`/courses/gdt-fundamentals/lesson/${nextPlayableLesson.no}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Watch Chapter {nextPlayableLesson.no}</span>
                    </Link>
                  </div>
                  {getGateExamAfterChapter(Number(nextPlayableLesson.no)) && (
                    <p className="mt-3 rounded-lg border border-slate-200/80 bg-[#F5F6F8] px-3 py-2 text-[11px] text-[#4E5563]">
                      Completing Chapter {nextPlayableLesson.no} unlocks{' '}
                      {getGateExamAfterChapter(Number(nextPlayableLesson.no))?.title}.
                    </p>
                  )}
                </>
              )}
            </article>

            {/* Certificate & Gate Pathway Card */}
            <article
              id="certificates"
              className="scroll-mt-20 rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-medium text-[#C81E2B]">Certification</span>
                  <h3 className="mt-1 text-base font-semibold tracking-tight text-[#14161A]">
                    Certificate pathway
                  </h3>
                </div>
                <GraduationCap className="h-5 w-5 text-[#687080]" strokeWidth={1.5} />
              </div>

              <p className="mt-1.5 text-xs text-[#4E5563] leading-relaxed">
                Finish Unit 1 chapters and clear all 3 Gate-Pass exams at {passPercentage}% or higher to qualify for practical verification and certification.
              </p>

              <div className="mt-4 space-y-2.5 rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#4E5563]">Chapters watched</span>
                  <span className="font-mono font-semibold text-[#14161A] tabular-nums">
                    {completedChapterCount}/{totalGdtChapters}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#4E5563]">Mandatory Gate-Pass exams</span>
                  <span className="font-mono font-semibold text-[#14161A] tabular-nums">
                    {gatesClearedCount}/{UNIT1_GATE_EXAMS.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#4E5563]">Practical lab status</span>
                  <span className="font-medium text-[#14161A] capitalize">
                    {student.practicalStatus}
                  </span>
                </div>
              </div>

              <Link
                href="/courses/gdt-fundamentals/quizzes"
                className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-4 text-xs font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
              >
                <span>Open Assessments &amp; Quizzes</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </article>
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
