'use client';

import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  Lock,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import LmsShell, { Panel } from '../../components/LmsShell';
import LoginDrawer from '../../components/LoginDrawer';
import SmartBackLink from '../../components/SmartBackLink';
import { getDashboardPath, useAuth } from '../../lib/auth-context';
import { getCourse, studentFeaturedTracks } from '../../lib/data';
import { useLearnerProgress } from '../../lib/learner-progress';
import {
  UNIT1_GATE_EXAMS,
  UNIT1_SYLLABUS_SECTIONS,
  getChapterScoreSummary,
  getGateExamById,
  unit1Quizzes,
  useUnit1QuizProgress,
} from '../../lib/unit1-quizzes';

export default function GdtFundamentalsPage() {
  const course = getCourse('gdt-fundamentals')!;
  const { role, isHydrated } = useAuth();
  const isAuthenticated = isHydrated && Boolean(role);
  const dashboardHref = role ? getDashboardPath(role) : '/login';
  const dashboardLabel =
    role === 'admin'
      ? 'Admin Dashboard'
      : role === 'tutor'
      ? 'Tutor Dashboard'
      : 'My learning';
  const [loginOpen, setLoginOpen] = useState(false);
  const [access, setAccess] = useState<{ videoAccess: Record<string, boolean>; unlocked: boolean } | null>(null);
  useEffect(() => { if (!isAuthenticated) return; fetch('/api/courses/access?courseId=gdt-fundamentals', { cache: 'no-store' }).then((r) => r.ok ? r.json() : null).then(setAccess).catch(() => setAccess(null)); }, [isAuthenticated]);

  // All 3 Udemy sections start expanded so visitors immediately see the structured curriculum
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    'sec-1': true,
    'sec-2': true,
    'sec-3': true,
  });

  const { progress } = useUnit1QuizProgress();
  const {
    passPercentage,
    isChapterUnlocked,
    isChapterCompleted,
    getCompletedChapterCount,
    isGatePassed,
  } = useLearnerProgress();

  const watchedCount = isAuthenticated ? getCompletedChapterCount('gdt-fundamentals') : 0;
  const passedCount = isAuthenticated
    ? unit1Quizzes.filter((ch) =>
        getChapterScoreSummary(ch, progress[ch.chapter], passPercentage).passed,
      ).length
    : 0;
  const gatesClearedCount = isAuthenticated
    ? UNIT1_GATE_EXAMS.filter((g) => isGatePassed('gdt-fundamentals', g.id)).length
    : 0;
  const progressPct =
    course.lessons.length > 0
      ? Math.round((watchedCount / course.lessons.length) * 100)
      : 0;

  // Dynamic primary resume target
  const nextPlayableLesson =
    course.lessons.find((lesson) => {
      const chNum = Number(lesson.no);
      return (
        Boolean(lesson.videoUrl) &&
        isChapterUnlocked('gdt-fundamentals', chNum, role) &&
        !isChapterCompleted('gdt-fundamentals', chNum)
      );
    }) ?? course.lessons[0];

  const plannedNextUnits = studentFeaturedTracks.filter((c) => c.status === 'coming-soon');

  const toggleSection = (secId: string) => {
    setOpenSections((prev) => ({ ...prev, [secId]: !prev[secId] }));
  };

  return (
    <LmsShell>
      {/* Course Header */}
      <section className="relative overflow-hidden border-b border-white/10 bg-[#18181B] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.12) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-8 sm:py-10">
          <SmartBackLink
            fallbackHref="/courses"
            fallbackLabel="Back to course catalog"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white"
          />

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="min-w-0 lg:col-span-7">
              {!isAuthenticated && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                    <Lock className="h-3 w-3" strokeWidth={1.5} /> Syllabus preview
                  </span>
                </div>
              )}

              <h1 className="text-2xl sm:text-[34px] font-semibold tracking-[-0.02em] text-white leading-tight">
                GD&amp;T Fundamentals for Manufacturing &amp; Inspection
              </h1>

              <p className="mt-3 text-sm sm:text-base leading-relaxed text-zinc-300 max-w-2xl">
                Build fluency in the language of design intent, from datums and degrees of freedom to feature control frames and MMC modifiers.
              </p>

              {isAuthenticated ? (
                <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                  <Link
                    href={`/courses/gdt-fundamentals/lesson/${nextPlayableLesson.no}`}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#C8102E] px-5 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(200,16,46,0.35)] transition-colors hover:bg-[#A50D26]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>
                      {watchedCount > 0
                        ? `Continue Chapter ${nextPlayableLesson.no}`
                        : 'Start Chapter 01'}
                    </span>
                  </Link>
                  <Link
                    href="/courses/gdt-fundamentals/quizzes"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#27272A] px-4 text-xs font-medium text-white transition-colors hover:border-[#C8102E] hover:bg-white/10"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#FFF1F3]" strokeWidth={1.5} /> Assessments &amp; Quizzes
                  </Link>
                  <Link
                    href="/courses/gdt-fundamentals/batch-qa"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#27272A] px-4 text-xs font-medium text-white transition-colors hover:border-[#C8102E] hover:bg-white/10"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#C8102E]" strokeWidth={1.5} /> Private Batch Q&amp;A
                  </Link>
                  <Link
                    href={dashboardHref}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-4 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    {dashboardLabel} <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                </div>
              ) : (
                <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLoginOpen(true)}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#C8102E] px-5 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(200,16,46,0.35)] transition-colors hover:bg-[#A50D26]"
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.5} /> Sign in to watch lectures
                  </button>
                  <Link
                    href="/login"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#27272A] px-4 text-xs font-medium text-white transition-colors hover:bg-white/10"
                  >
                    Sign-in page <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                </div>
              )}
            </div>

            {/* Course Summary Card */}
            <div className="min-w-0 w-full lg:col-span-5">
              <div className="rounded-xl border border-white/10 bg-[#27272A] p-5 sm:p-6 text-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-zinc-300 tabular-nums">
                    {course.courseCode}
                  </span>
                  {isAuthenticated ? (
                    <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                      Enrolled
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                      <Lock className="h-3 w-3" strokeWidth={1.5} /> Preview only
                    </span>
                  )}
                </div>

                {isAuthenticated ? (
                  <>
                    <div className="mt-6 flex items-end justify-between">
                      <div>
                        <div className="font-mono text-3xl sm:text-4xl font-semibold text-white tabular-nums">
                          {progressPct}%
                        </div>
                        <p className="mt-1 text-xs text-zinc-300 tabular-nums">
                          {watchedCount} of {course.lessons.length} completed
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-semibold text-white tabular-nums">
                          3 sections · {course.lessons.length} chapters
                        </p>
                        <p className="text-xs text-zinc-300 tabular-nums">{course.totalDuration} total</p>
                      </div>
                    </div>

                    <div className="mt-4 h-2 w-full rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#16A34A] transition-[width] duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="mt-6 flex items-end justify-between">
                    <div>
                      <div className="text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                        {course.lessons.length} chapters
                      </div>
                      <p className="mt-1 text-xs text-zinc-300">Sign in required for video playback</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-white tabular-nums">
                        3 sections · 3 assessments
                      </p>
                      <p className="text-xs text-zinc-300 tabular-nums">{course.totalDuration}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Curriculum Syllabus (Udemy-Style Collapsible Accordions) */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 space-y-8 lg:col-span-8">
            <div>
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-[#14161A]">
                    {isAuthenticated ? 'Unit 1: Lectures & Milestone Assessments' : 'Syllabus outline'}
                  </h2>
                </div>
                <span className="text-xs text-[#6B7280] tabular-nums">
                  {UNIT1_SYLLABUS_SECTIONS.length} sections · {course.lessons.length} chapters ·{' '}
                  {course.totalDuration}
                </span>
              </div>

              {!isAuthenticated && (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-[#4E5563]">
                  <div className="flex items-center gap-2.5">
                    <Lock className="h-4 w-4 shrink-0 text-[#C81E2B]" strokeWidth={1.5} />
                    <span>Sign in to unlock lecture videos and milestone assessments.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLoginOpen(true)}
                    className="shrink-0 w-fit rounded-lg bg-[#14161A] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                  >
                    Sign in
                  </button>
                </div>
              )}

              <div className="mt-4 space-y-4">
                {UNIT1_SYLLABUS_SECTIONS.map((section) => {
                  const isOpen = openSections[section.id] ?? true;
                  const sectionLessons = course.lessons.filter((l) =>
                    section.chapters.includes(Number(l.no)),
                  );
                  const gateExam = getGateExamById(section.gateId);
                  const gatePassed =
                    isAuthenticated && gateExam
                      ? isGatePassed('gdt-fundamentals', gateExam.id)
                      : false;
                  const sectionCompletedCount = isAuthenticated
                    ? sectionLessons.filter((l) =>
                        isChapterCompleted('gdt-fundamentals', Number(l.no)),
                      ).length
                    : 0;
                  const gateAccessible =
                    isAuthenticated &&
                    gateExam &&
                    (role === 'admin' || role === 'tutor' ||
                      isChapterCompleted('gdt-fundamentals', gateExam.afterChapter) ||
                      isChapterUnlocked('gdt-fundamentals', gateExam.afterChapter, role));

                  return (
                    <div
                      key={section.id}
                      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                    >
                      {/* Accordion Header */}
                      <button
                        type="button"
                        onClick={() => toggleSection(section.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-3 bg-slate-50/80 px-4 sm:px-5 py-3.5 text-left transition-colors hover:bg-slate-100/70"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#4E5563] transition-transform duration-200 ${
                              isOpen ? 'rotate-0' : '-rotate-90'
                            }`}
                            strokeWidth={1.75}
                          />
                          <div className="min-w-0">
                            <span className="block text-[11px] font-medium leading-4 text-[#C81E2B]">
                              {section.sectionLabel} · Chapters {String(section.chapters[0]).padStart(2, '0')}–
                              {String(section.chapters[section.chapters.length - 1]).padStart(2, '0')}
                            </span>
                            <span className="block break-words text-sm font-semibold text-[#14161A] sm:truncate">
                              {section.title}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isAuthenticated && (
                            <span className="hidden sm:inline-block font-mono text-xs text-[#6B7280] tabular-nums">
                              {sectionCompletedCount}/{sectionLessons.length} done
                            </span>
                          )}
                          {gateExam && (
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                gatePassed
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-slate-200 bg-white text-[#4E5563]'
                              }`}
                            >
                              {gatePassed ? `Gate ${gateExam.number} cleared` : `Gate ${gateExam.number}`}
                            </span>
                          )}
                        </div>
                      </button>

                      {/* Section Chapters & Checkpoint */}
                      <div
                        aria-hidden={!isOpen}
                        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-precision ${
                          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                        }`}
                      >
                        <div className="min-h-0 overflow-hidden">
                          <div className="divide-y divide-slate-200 border-t border-slate-200">
                          {sectionLessons.map((lesson) => {
                            const chNum = Number(lesson.no);
                            const quizMeta = unit1Quizzes.find((q) => q.chapter === chNum);
                            const quizSummary = quizMeta
                              ? getChapterScoreSummary(quizMeta, progress[chNum], passPercentage)
                              : null;
                            const unlocked = Boolean(access?.videoAccess[lesson.no]);
                            const watched =
                              isAuthenticated && isChapterCompleted('gdt-fundamentals', chNum);
                            const isPassed = isAuthenticated && Boolean(quizSummary?.passed);

                            return (
                              <div
                                key={lesson.no}
                                className={`flex flex-col sm:flex-row sm:items-center gap-3 p-4 transition-colors ${
                                  isAuthenticated && !unlocked
                                    ? 'bg-slate-50/70 opacity-50'
                                    : 'hover:bg-slate-50/60'
                                }`}
                              >
                                <div className="flex items-start gap-3 sm:contents">
                                  <div
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-medium ${
                                      watched || isPassed
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : unlocked && lesson.videoUrl
                                        ? 'bg-slate-100 text-[#14161A]'
                                        : 'bg-slate-100 text-[#6B7280]'
                                    }`}
                                  >
                                    {watched || isPassed ? (
                                      <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                                    ) : unlocked && lesson.videoUrl ? (
                                      <Play className="h-3.5 w-3.5 fill-current" />
                                    ) : (
                                      <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    )}
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                                        Chapter {lesson.no}
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-xs text-[#6B7280] tabular-nums">
                                        <Clock3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                        {lesson.duration}
                                      </span>
                                    </div>
                                    <h3 className="mt-0.5 text-sm font-semibold text-[#14161A]">
                                      {lesson.title}
                                    </h3>
                                    <p className="mt-1 text-xs leading-relaxed text-[#4E5563]">
                                      {lesson.summary}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-12 sm:pl-0">
                                  {!isAuthenticated ? (
                                    <button
                                      type="button"
                                      onClick={() => setLoginOpen(true)}
                                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-[#4E5563] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
                                    >
                                      <Lock className="h-3 w-3" strokeWidth={1.5} />
                                      <span>Sign in</span>
                                    </button>
                                  ) : !unlocked ? (
                                    <><Link href="/courses/gdt-fundamentals/checkout?plan=gdt-fundamentals" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-3 text-xs font-medium text-white"> <Lock className="h-3 w-3" />Unlock course</Link><Link href="/courses/fee-exemption?courseId=gdt-fundamentals" className="inline-flex h-9 items-center rounded-lg border px-3 text-xs">Request fee exemption</Link></>
                                  ) : lesson.videoUrl ? (
                                    <>
                                      <Link
                                        href={`/courses/gdt-fundamentals/lesson/${lesson.no}`}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14161A] px-3 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                                      >
                                        <Play className="h-3 w-3 fill-current" />
                                        <span>Watch</span>
                                      </Link>
                                      {quizMeta && (
                                        <Link
                                          href={`/courses/gdt-fundamentals/lesson/${lesson.no}?mode=test`}
                                          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                                            quizSummary?.passed
                                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                              : 'border-slate-200 bg-white text-[#4E5563] hover:border-slate-300 hover:text-[#14161A]'
                                          }`}
                                        >
                                          <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                                          <span>
                                            {quizSummary?.passed
                                              ? `${quizSummary.correctCount}/${quizSummary.total}`
                                              : 'Check'}
                                          </span>
                                        </Link>
                                      )}
                                    </>
                                  ) : (
                                    <Link
                                      href={`/courses/gdt-fundamentals/quizzes/?chapter=${chNum}`}
                                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-[#4E5563] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
                                    >
                                      <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                                      <span>Chapter 09 check</span>
                                    </Link>
                                  )}
                                </div>
                              </div>
                            );
                          })}

                          {/* Mandatory Section Gate-Pass Checkpoint */}
                          {gateExam && (
                            <div
                              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 ${
                                gatePassed
                                  ? 'bg-emerald-50/50'
                                  : isAuthenticated && !gateAccessible
                                  ? 'bg-slate-50/80 opacity-60'
                                  : 'bg-rose-50/40'
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <div
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                                    gatePassed
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                      : 'border-rose-200 bg-white text-[#C81E2B]'
                                  }`}
                                >
                                  <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#14161A]">
                                    {gateExam.title}
                                  </p>
                                  <p className="mt-0.5 text-xs text-[#4E5563]">
                                    {gatePassed
                                      ? `Cleared (${passPercentage}% threshold met).`
                                      : `Mandatory 15-question assessment · ${passPercentage}% required.`}
                                  </p>
                                </div>
                              </div>

                              <div className="shrink-0 pl-12 sm:pl-0">
                                {!isAuthenticated ? (
                                  <button
                                    type="button"
                                    onClick={() => setLoginOpen(true)}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-[#4E5563] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
                                  >
                                    <Lock className="h-3 w-3" strokeWidth={1.5} />
                                    <span>Sign in</span>
                                  </button>
                                ) : gateAccessible ? (
                                  <Link
                                    href={`/courses/gdt-fundamentals/quizzes/?gate=${gateExam.id}`}
                                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors ${
                                      gatePassed
                                        ? 'border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50'
                                        : 'bg-[#C81E2B] text-white hover:bg-[#A81824]'
                                    }`}
                                  >
                                    <span>{gatePassed ? 'Review' : 'Take Assessment'}</span>
                                    <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                                  </Link>
                                ) : (
                                  <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 text-xs font-medium text-[#6B7280] cursor-not-allowed">
                                    <Lock className="h-3 w-3" strokeWidth={1.5} />
                                    <span>Gate locked</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Next Planned Units (Unit 2: CMM & Unit 3: ISO 9001:2015 QMS) */}
            {plannedNextUnits.length > 0 && (
              <div>
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <span className="font-mono text-xs font-medium text-[#C81E2B]">Next planned units</span>
                    <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#14161A]">
                      Continuation pathway (Units 2 &amp; 3)
                    </h2>
                  </div>
                  <Link
                    href={isAuthenticated ? dashboardHref : '/#tracks'}
                    className="text-xs font-medium text-[#C81E2B] hover:underline"
                  >
                    {role === 'learner'
                      ? 'View all on dashboard'
                      : role === 'admin'
                      ? 'Open admin console'
                      : role === 'tutor'
                      ? 'Open tutor console'
                      : 'Browse all tracks'}
                  </Link>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {plannedNextUnits.map((unitCourse) => (
                    <div
                      key={unitCourse.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#6B7280]">
                            {unitCourse.units[0]?.unitLabel} · {unitCourse.courseCode}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-[#6B7280]">
                            <Lock className="h-3 w-3" strokeWidth={1.5} />
                            Upcoming
                          </span>
                        </div>
                        <h3 className="mt-2.5 text-base font-semibold text-[#14161A]">
                          {unitCourse.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#4E5563] line-clamp-2">
                          {unitCourse.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-[#6B7280] tabular-nums">
                          <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
                          {unitCourse.lessons.length} chapters · {unitCourse.totalDuration}
                        </span>
                        <Link
                          href={`/courses/${unitCourse.id}`}
                          className="inline-flex items-center gap-1 font-medium text-[#C81E2B] hover:underline"
                        >
                          <span>Preview syllabus</span>
                          <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Specifications Panel */}
          <div className="min-w-0 space-y-5 lg:col-span-4">
            <Panel className="p-5 sm:p-6">
              <h3 className="text-lg font-semibold text-[#14161A]">Learning outcomes</h3>

              <ul className="mt-4 space-y-2.5 border-t border-slate-200 pt-4 text-xs text-[#4E5563]">
                {[
                  'Establish repeatable 3-2-1 Datum Reference Frames',
                  'Calculate bonus tolerances with MMC and LMC modifiers',
                  'Interpret flatness, straightness, and parallelism controls',
                  'Verify true position callouts using coordinate inspection',
                ].map((outcome) => (
                  <li key={outcome} className="flex gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.5} />
                    <span>{outcome}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between text-xs text-[#6B7280] mb-4">
                  <span>Governing standard</span>
                  <span className="font-semibold text-[#14161A]">ASME Y14.5-2018</span>
                </div>
                {isAuthenticated ? (
                  <Link
                    href={`/courses/gdt-fundamentals/lesson/${nextPlayableLesson.no}`}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#14161A] text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                  >
                    Continue learning <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLoginOpen(true)}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#14161A] text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.5} /> Sign in to unlock
                  </button>
                )}
              </div>
            </Panel>
          </div>
        </div>
      </section>

      <LoginDrawer open={loginOpen} onClose={() => setLoginOpen(false)} stayOnPage />
    </LmsShell>
  );
}
