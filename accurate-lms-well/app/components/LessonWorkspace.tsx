'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  HelpCircle,
  Lock,
  PanelRightOpen,
  Pin,
  PinOff,
  PlayCircle,
  ShieldCheck,
  StickyNote,
  Trophy,
  X,
} from 'lucide-react';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import ChapterQuiz from './ChapterQuiz';
import CourseSequenceCard from './CourseSequenceCard';
import GatePassQuiz from './GatePassQuiz';
import LessonPersonalNotes from './LessonPersonalNotes';
import LessonQuestionPanel from './LessonQuestionPanel';
import LessonRatingPrompt from './LessonRatingPrompt';
import VideoPlayer from './VideoPlayer';
import RequireLessonAuth from './RequireLessonAuth';
import LmsShell from './LmsShell';
import { LessonWorkspaceSkeleton } from './Skeletons';
import SmartBackLink from './SmartBackLink';
import { useAuth } from '../lib/auth-context';
import { getCourse, type Lesson } from '../lib/data';
import { useLearnerProgress } from '../lib/learner-progress';
import { useNavigationHistory } from '../lib/navigation-history';
import { PersonalNotesProvider } from '../lib/use-personal-notes';
import {
  UNIT1_GATE_EXAMS,
  getChapterScoreSummary,
  getGateExamAfterChapter,
  getUnit1Chapter,
  unit1Quizzes,
  useUnit1QuizProgress,
} from '../lib/unit1-quizzes';

export type LessonExtraTab = {
  id: string;
  label: string;
  content: React.ReactNode;
};

type LessonViewMode = 'lecture' | 'test' | 'gate';

type LessonWorkspaceProps = {
  courseId: string;
  lesson: Lesson;
  prevHref?: string;
  prevLabel?: string;
  nextHref?: string;
  nextLabel?: string;
  extraTabs?: LessonExtraTab[];
  referenceHeading?: string;
};

function LessonWorkspaceInner({
  courseId,
  lesson,
  prevHref,
  prevLabel,
  nextHref,
  nextLabel,
  extraTabs,
  referenceHeading,
}: LessonWorkspaceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const defaultTab = extraTabs && extraTabs.length > 0 ? extraTabs[0].id : 'overview';
  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  const [viewMode, setViewMode] = useState<LessonViewMode>('lecture');
  const [pinVideo, setPinVideo] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarPanel, setSidebarPanel] = useState<'content' | 'notes' | 'questions'>('content');
  const [mobileNotesOpen, setMobileNotesOpen] = useState(false);
  const [mobileQuestionsOpen, setMobileQuestionsOpen] = useState(false);
  const [progressPopoverOpen, setProgressPopoverOpen] = useState(false);
  const [lectureJustEnded, setLectureJustEnded] = useState(false);
  const [autoAdvanceSec, setAutoAdvanceSec] = useState<number | null>(null);
  const [seekRequest, setSeekRequest] = useState<{
    time: number;
    language?: 'en' | 'kn' | 'mr' | null;
    nonce: number;
  } | null>(null);
  const [seekNotice, setSeekNotice] = useState<string | null>(null);
  const currentPlaybackTimeRef = useRef(0);
  const videoSectionRef = useRef<HTMLDivElement | null>(null);
  const progressPopoverRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();

  const { role } = useAuth();
  const [paidAccess, setPaidAccess] = useState<boolean | null>(null);
  const isManager = role === 'admin';
  const { getBackTarget } = useNavigationHistory();
  const {
    passPercentage,
    preferredLanguage,
    setPreferredLanguage,
    getChapterProgress,
    recordVideoProgress,
    isChapterCompleted,
    isChapterUnlocked,
    isGatePassed,
    getLessonRating,
    submitLessonRating,
  } = useLearnerProgress();

  const chapterNum = Number(lesson.no);
  useEffect(() => {
    let active = true;
    fetch('/api/courses/access?courseId=gdt-fundamentals', { cache: 'no-store' })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => { if (active) setPaidAccess(data?.videoAccess?.[lesson.no] ?? false); })
      .catch(() => { if (active) setPaidAccess(false); });
    return () => { active = false; };
  }, [lesson.no]);
  const quizData = getUnit1Chapter(chapterNum);
  const { progress } = useUnit1QuizProgress();
  const quizSummary = getChapterScoreSummary(quizData, progress[chapterNum], passPercentage);

  const chapterWatch = getChapterProgress('gdt-fundamentals', chapterNum);
  const isWatched = isChapterCompleted('gdt-fundamentals', chapterNum);
  const restrictSeek = !isManager && !isWatched;
  const currentUnlocked = paidAccess === true;
  const nextChapterNum = chapterNum + 1;
  const gateAfterCurrent = getGateExamAfterChapter(chapterNum);
  const gatePassed = gateAfterCurrent
    ? isGatePassed('gdt-fundamentals', gateAfterCurrent.id)
    : true;
  const isNextUnlocked = nextHref
    ? isChapterUnlocked('gdt-fundamentals', nextChapterNum, role)
    : true;
  const chapterRating = getLessonRating('gdt-fundamentals', chapterNum);
  const ratingSatisfied = isManager || Boolean(chapterRating);
  const canAdvanceNext = isNextUnlocked && ratingSatisfied;
  const needsRatingBeforeAdvance = isWatched && !ratingSatisfied;

  // Determine the actual unblocking action when the current chapter is locked
  const courseLessons = getCourse('gdt-fundamentals')?.lessons ?? [];
  const videoLessons = courseLessons.filter((l) => Boolean(l.videoUrl));
  const completedVideosCount = videoLessons.filter((l) =>
    isChapterCompleted('gdt-fundamentals', Number(l.no)),
  ).length;
  const totalVideoCount = videoLessons.length || 8;
  const coursePct = Math.round((completedVideosCount / totalVideoCount) * 100);
  const allVideosCompleted = completedVideosCount >= totalVideoCount;
  const gatesPassedCount = UNIT1_GATE_EXAMS.filter((g) =>
    isGatePassed('gdt-fundamentals', g.id),
  ).length;
  const allGatesPassed = gatesPassedCount >= UNIT1_GATE_EXAMS.length;
  const checksPassedCount = unit1Quizzes.filter(
    (ch) => getChapterScoreSummary(ch, progress[ch.chapter], passPercentage).passed,
  ).length;
  const blockingGateBeforeCurrent = getGateExamAfterChapter(chapterNum - 1);
  const blockedByPrevGate =
    Boolean(blockingGateBeforeCurrent) &&
    isChapterCompleted('gdt-fundamentals', chapterNum - 1) &&
    !isGatePassed('gdt-fundamentals', blockingGateBeforeCurrent!.id);
  const fallbackUnlockedLesson =
    courseLessons.find((l) => {
      const n = Number(l.no);
      return Boolean(l.videoUrl) && isChapterUnlocked('gdt-fundamentals', n, role) && !isChapterCompleted('gdt-fundamentals', n);
    }) ??
    courseLessons.find((l) => Boolean(l.videoUrl) && isChapterUnlocked('gdt-fundamentals', Number(l.no), role)) ??
    courseLessons[0];

  // Reset end-of-lecture state when switching chapters
  useEffect(() => {
    setLectureJustEnded(false);
    setAutoAdvanceSec(null);
  }, [lesson.no]);

  // Auto-advance countdown when a lecture finishes and next chapter is unlocked
  useEffect(() => {
    if (autoAdvanceSec === null) return;
    if (autoAdvanceSec <= 0) {
      if (canAdvanceNext && nextHref) {
        router.push(nextHref);
      }
      setAutoAdvanceSec(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoAdvanceSec((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [autoAdvanceSec, canAdvanceNext, nextHref, router]);

  // If learner submits rating right after lecture ended, offer immediate next-step
  useEffect(() => {
    if (!lectureJustEnded || !canAdvanceNext || !nextHref) return;
    setAutoAdvanceSec((prev) => (prev === null ? 5 : prev));
  }, [lectureJustEnded, canAdvanceNext, nextHref]);

  // Close progress popover on outside click or Escape
  useEffect(() => {
    if (!progressPopoverOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (
        progressPopoverRef.current &&
        !progressPopoverRef.current.contains(e.target as Node)
      ) {
        setProgressPopoverOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProgressPopoverOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [progressPopoverOpen]);

  // Sync viewMode with ?mode= query param
  useEffect(() => {
    const mode = searchParams.get('mode');
    if (mode === 'test') {
      setViewMode('test');
    } else if (mode === 'gate' && gateAfterCurrent) {
      setViewMode('gate');
    } else {
      setViewMode('lecture');
    }
  }, [searchParams, lesson.no, gateAfterCurrent]);

  // Handle ?t=<seconds>&lang=<en|kn|mr> deep-links (e.g. from Tutor "View Video Moment")
  const appliedQuerySeekRef = useRef<string | null>(null);
  useEffect(() => {
    const tParam = searchParams.get('t');
    const langParam = searchParams.get('lang');
    if (tParam === null && langParam === null) return;
    const key = `${lesson.no}:${tParam ?? ''}:${langParam ?? ''}`;
    if (appliedQuerySeekRef.current === key) return;

    const parsedTime = tParam !== null ? Number(tParam) : 0;
    const validTime = Number.isFinite(parsedTime) && parsedTime >= 0 ? Math.floor(parsedTime) : 0;
    const validLang: 'en' | 'kn' | 'mr' | null =
      langParam === 'en' || langParam === 'kn' || langParam === 'mr' ? langParam : null;

    appliedQuerySeekRef.current = key;
    setSeekRequest({ time: validTime, language: validLang, nonce: Date.now() });
  }, [searchParams, lesson.no]);

  const changeViewMode = useCallback(
    (nextMode: LessonViewMode) => {
      setViewMode(nextMode);
      const basePath = pathname || `/courses/gdt-fundamentals/lesson/${lesson.no}`;
      const targetUrl =
        nextMode === 'lecture'
          ? basePath
          : `${basePath}?mode=${nextMode}`;
      router.replace(targetUrl, { scroll: false });
    },
    [pathname, lesson.no, router],
  );

  const backTarget = getBackTarget({
    skipPrefixes: ['/courses/gdt-fundamentals/lesson'],
    fallbackHref: '/courses/gdt-fundamentals',
    fallbackLabel: 'GD&T Fundamentals',
  });
  const showCourseBreadcrumb = backTarget.href !== '/courses/gdt-fundamentals';

  const gateNextHref = nextHref
    ? nextHref
    : role === 'learner'
    ? '/dashboard#certificates'
    : '/courses/gdt-fundamentals/quizzes/?chapter=9';
  const gateNextLabel = nextHref
    ? `Continue to Chapter ${String(nextChapterNum).padStart(2, '0')}`
    : role === 'learner'
    ? 'View certificate pathway'
    : 'Open Chapter 09 check';

  const resolvedNextHref = nextHref ?? '/courses/gdt-fundamentals/quizzes/?gate=gate-3';
  const resolvedNextLabel = nextHref
    ? `Continue to Chapter ${String(nextChapterNum).padStart(2, '0')}`
    : 'Open Final Assessment';

  const baseTabs: LessonExtraTab[] =
    extraTabs && extraTabs.length > 0
      ? extraTabs
      : [
          {
            id: 'overview',
            label: 'Overview',
            content: (
              <div className="space-y-4 text-xs text-[#4E5563]">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#14161A]">
                    <BookOpen className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.5} />
                    <span>Lesson summary</span>
                  </div>
                  <p className="mt-2 leading-relaxed">{lesson.summary}</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#14161A]">
                    <ClipboardCheck className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.5} />
                    <span>Topic focus</span>
                  </div>
                  <p className="mt-1.5 leading-relaxed">{quizData.topicFocus}</p>
                </div>
              </div>
            ),
          },
          {
            id: 'takeaways',
            label: 'Key takeaways',
            content: (
              <div className="space-y-3 text-xs text-[#4E5563]">
                {quizData.questions.slice(0, 3).map((q) => (
                  <div key={q.no} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.5} />
                      <div>
                        <p className="font-semibold text-[#14161A]">{q.options[q.answerIndex]}</p>
                        <p className="mt-1 leading-relaxed">{q.explanation}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ),
          },
        ];

  const handleSeekToTimestamp = useCallback(
    (seconds: number, language?: 'en' | 'kn' | 'mr' | null) => {
      setSeekRequest({ time: seconds, language: language ?? null, nonce: Date.now() });
      const el = videoSectionRef.current;
      if (el && typeof window !== 'undefined') {
        const rect = el.getBoundingClientRect();
        if (rect.top < 56 || rect.bottom > window.innerHeight) {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    },
    [],
  );

  const tabs: LessonExtraTab[] = [
    ...baseTabs,
    {
      id: 'personal-notes',
      label: 'Personal Notes',
      content: (
        <LessonPersonalNotes
          variant="tab"
          lessonTitle={lesson.title}
          activeLanguage={preferredLanguage}
          getCurrentPlaybackTime={() => currentPlaybackTimeRef.current}
          onSeekToTimestamp={handleSeekToTimestamp}
          seekNotice={seekNotice}
        />
      ),
    },
  ];

  return (
    <RequireLessonAuth lessonTitle={`Unit 1, Chapter ${chapterNum}: ${lesson.title}`}>
      {/* Udemy-style Course Theater Header */}
      <div className="border-b border-slate-200 bg-[#14161A] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-10">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3 text-xs">
            <SmartBackLink
              skipPrefixes={['/courses/gdt-fundamentals/lesson']}
              fallbackHref="/courses/gdt-fundamentals"
              fallbackLabel="GD&T Fundamentals"
              compactLabel="Back"
              className="inline-flex shrink-0 items-center gap-1.5 font-medium text-white/80 transition-colors hover:text-white"
            />
            {showCourseBreadcrumb && (
              <>
                <span className="hidden sm:inline text-white/25">/</span>
                <Link
                  href="/courses/gdt-fundamentals"
                  className="hidden sm:inline shrink-0 font-medium text-white/70 transition-colors hover:text-white"
                >
                  GD&amp;T Fundamentals
                </Link>
              </>
            )}
            <span className="text-white/25">/</span>
            <span className="font-mono text-[11px] text-white/75 tabular-nums shrink-0">
              Ch {lesson.no} of 09
            </span>
            <span className="hidden md:inline text-white/25">/</span>
            <span className="hidden md:inline truncate font-medium text-white">{lesson.title}</span>
          </div>

          <div
            ref={progressPopoverRef}
            className="relative grid min-w-0 w-full max-w-full grid-cols-[1fr_auto] items-center gap-2 min-[360px]:grid-cols-[auto_minmax(0,1fr)_auto] sm:w-auto"
          >
            {/* Udemy-style Your Progress Ring & Popover */}
            <div className="col-start-1 row-start-1 min-w-0">
              <button
                type="button"
                onClick={() => setProgressPopoverOpen((prev) => !prev)}
                aria-expanded={progressPopoverOpen}
                className="inline-flex h-8 items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-medium text-white/90 transition-colors hover:bg-white/10"
              >
                <span className="relative inline-flex h-5 w-5 items-center justify-center">
                  <svg className="h-5 w-5 -rotate-90" viewBox="0 0 24 24" aria-hidden="true">
                    <circle
                      cx="12"
                      cy="12"
                      r="9.5"
                      fill="none"
                      stroke="rgba(255,255,255,0.2)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="9.5"
                      fill="none"
                      stroke={allVideosCompleted ? '#22C55E' : '#C81E2B'}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 9.5}
                      strokeDashoffset={
                        2 * Math.PI * 9.5 * (1 - Math.min(100, coursePct) / 100)
                      }
                    />
                  </svg>
                  {allVideosCompleted && (
                    <Trophy className="absolute h-2.5 w-2.5 text-emerald-400" strokeWidth={2} />
                  )}
                </span>
                <span className="hidden sm:inline">Your progress</span>
                <span className="font-mono text-[11px] text-white/75 tabular-nums sm:hidden">
                  {completedVideosCount}/{totalVideoCount}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-white/60" strokeWidth={1.75} />
              </button>

              {progressPopoverOpen && (
                <div
                  role="dialog"
                  aria-label="Course progress summary"
                  className="absolute right-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-4 text-[#14161A] shadow-xl"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#14161A]">
                      {completedVideosCount} of {totalVideoCount} lectures complete
                    </p>
                    <span className="font-mono text-[11px] font-semibold text-[#C81E2B] tabular-nums">
                      {coursePct}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        allVideosCompleted ? 'bg-emerald-600' : 'bg-[#C81E2B]'
                      }`}
                      style={{ width: `${coursePct}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-[#4E5563]">
                    <span>Milestone assessments passed</span>
                    <span className="font-mono font-semibold text-[#14161A] tabular-nums">
                      {gatesPassedCount}/{UNIT1_GATE_EXAMS.length}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#4E5563]">
                    <span>Practice quizzes passed</span>
                    <span className="font-mono font-semibold text-[#14161A] tabular-nums">
                      {checksPassedCount}/{unit1Quizzes.length}
                    </span>
                  </div>
                  {allVideosCompleted && (
                    <div className="mt-3 border-t border-slate-100 pt-3">
                      <Link
                        href={
                          allGatesPassed
                            ? role === 'learner'
                              ? '/dashboard#certificates'
                              : '/courses/gdt-fundamentals/quizzes'
                            : '/courses/gdt-fundamentals/quizzes/?gate=gate-3'
                        }
                        onClick={() => setProgressPopoverOpen(false)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                      >
                        <Award className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>
                          {allGatesPassed
                            ? role === 'learner'
                              ? 'View certificate'
                              : 'Open assessments'
                            : 'Complete Final Assessment'}
                        </span>
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              role="group"
              aria-label="Lesson navigation controls"
              className="contents"
            >
            {currentUnlocked && (
              <div className="col-span-2 row-start-2 min-w-0 max-w-full justify-self-center min-[360px]:col-span-1 min-[360px]:col-start-2 min-[360px]:row-start-1">
              <div className="inline-flex max-w-full flex-wrap rounded-lg border border-white/15 bg-white/5 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => changeViewMode('lecture')}
                  className={`relative inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-medium transition-colors ${
                    viewMode === 'lecture'
                      ? 'text-[#14161A]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {viewMode === 'lecture' && (
                    <motion.span
                      layoutId="lesson-view-mode"
                      transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 rounded-md bg-white"
                      aria-hidden="true"
                    />
                  )}
                  <PlayCircle className="relative z-10 h-3.5 w-3.5" strokeWidth={1.5} />
                  <span className="relative z-10">Lecture</span>
                </button>
                <button
                  type="button"
                  onClick={() => changeViewMode('test')}
                  className={`relative inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-medium transition-colors ${
                    viewMode === 'test'
                      ? 'text-white'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {viewMode === 'test' && (
                    <motion.span
                      layoutId="lesson-view-mode"
                      transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 rounded-md bg-[#C81E2B]"
                      aria-hidden="true"
                    />
                  )}
                  <ClipboardCheck className="relative z-10 h-3.5 w-3.5" strokeWidth={1.5} />
                  <span className="relative z-10">Quiz ({quizSummary.checkedCount}/{quizSummary.total})</span>
                </button>
                {gateAfterCurrent && (
                  <button
                    type="button"
                    onClick={() => changeViewMode('gate')}
                    className={`relative inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-medium transition-colors ${
                      viewMode === 'gate'
                        ? 'text-white'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {viewMode === 'gate' && (
                      <motion.span
                        layoutId="lesson-view-mode"
                        transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded-md bg-[#C81E2B]"
                        aria-hidden="true"
                      />
                    )}
                    <ShieldCheck className="relative z-10 h-3.5 w-3.5" strokeWidth={1.5} />
                    <span className="relative z-10">Assessment {gateAfterCurrent.number}</span>
                  </button>
                )}
              </div>
              </div>
            )}

            <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-2 min-[360px]:col-start-3">
            {prevHref && (
              <Link
                href={prevHref}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 px-2.5 text-xs font-medium text-white/85 transition-colors hover:bg-white/10"
                aria-label={`Previous chapter (${prevLabel ?? 'Prev'})`}
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="hidden sm:inline">Prev</span>
              </Link>
            )}

            {nextHref &&
              (isNextUnlocked ? (
                <Link
                  href={nextHref}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 px-2.5 text-xs font-medium text-white/85 transition-colors hover:bg-white/10"
                  aria-label={`Next chapter (${nextLabel ?? 'Next'})`}
                >
                  <span className="hidden sm:inline">Next</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              ) : (
                <span
                  title={
                    gateAfterCurrent && !gatePassed
                      ? `Pass Assessment ${gateAfterCurrent.number} (${passPercentage}%) to unlock Chapter ${String(nextChapterNum).padStart(2, '0')}`
                      : 'Complete this lecture video to unlock the next chapter'
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-xs font-medium text-white/40 cursor-not-allowed"
                >
                  <Lock className="h-3 w-3" strokeWidth={1.5} />
                  <span className="hidden sm:inline">Next</span>
                </span>
              ))}

            {!sidebarOpen && currentUnlocked && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
              >
                <PanelRightOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Course content</span>
              </button>
            )}
            </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Udemy Workspace */}
      <section className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
        {!currentUnlocked ? (
          <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 sm:p-8 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#6B7280]">
              <Lock className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <h1 className="mt-4 text-lg font-semibold text-[#14161A]">
              Chapter {lesson.no} is locked
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#4E5563]">
              {blockedByPrevGate && blockingGateBeforeCurrent
                ? `Pass ${blockingGateBeforeCurrent.title} (${passPercentage}% required) to unlock Chapter ${lesson.no}.`
                : `Complete Chapter ${String(chapterNum - 1).padStart(2, '0')} and pass any required milestone assessment (${passPercentage}%) to unlock this chapter.`}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {blockedByPrevGate && blockingGateBeforeCurrent ? (
                <Link
                  href={`/courses/gdt-fundamentals/quizzes/?gate=${blockingGateBeforeCurrent.id}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#A81824]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Take Assessment {blockingGateBeforeCurrent.number}</span>
                </Link>
              ) : fallbackUnlockedLesson ? (
                <Link
                  href={`/courses/gdt-fundamentals/lesson/${fallbackUnlockedLesson.no}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Go to Chapter {fallbackUnlockedLesson.no}</span>
                </Link>
              ) : null}
              <Link
                href="/courses/gdt-fundamentals/quizzes"
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-[#14161A] transition-colors hover:bg-slate-50"
              >
                Open Assessments
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Main Stage (8 cols when sidebar open, 12 cols when collapsed) */}
            <div
              key={viewMode}
              className={`min-w-0 space-y-5 animate-panel-enter ${
                sidebarOpen ? 'lg:col-span-8' : 'lg:col-span-12'
              }`}
            >
              {viewMode === 'lecture' ? (
                <>
                  <div
                    ref={videoSectionRef}
                    className={`-mx-4 sm:mx-0 rounded-none sm:rounded-2xl bg-[#18181B] sm:p-2.5 shadow-[0_12px_32px_rgba(24,24,27,0.16)] ${
                      pinVideo
                        ? 'sticky top-16 z-30'
                        : ''
                    }`}
                  >
                    <VideoPlayer
                      lessonKey={lesson.no}
                      videoUrl={lesson.videoUrl!}
                      languageSources={lesson.videoUrls}
                      activeLanguage={preferredLanguage}
                      onLanguageChange={setPreferredLanguage}
                      initialMaxWatched={chapterWatch.maxWatchedTime}
                      restrictForwardSeek={restrictSeek}
                      seekRequest={seekRequest}
                      onSeekFeedback={(fb) => {
                        setSeekNotice(fb.message);
                      }}
                      onPlaybackTimeChange={(cur) => {
                        currentPlaybackTimeRef.current = cur;
                      }}
                      onProgressMilestone={(cur, dur, completed) => {
                        if (isManager) return;
                        recordVideoProgress('gdt-fundamentals', chapterNum, cur, dur, completed);
                      }}
                      onEnded={() => {
                        if (isManager) return;
                        recordVideoProgress(
                          'gdt-fundamentals',
                          chapterNum,
                          chapterWatch.duration || 1,
                          chapterWatch.duration || 1,
                          true,
                        );
                        setLectureJustEnded(true);
                        if (canAdvanceNext && nextHref) {
                          setAutoAdvanceSec(5);
                        }
                      }}
                      title={lesson.title}
                      unitLabel={`Unit 1: Chapter ${chapterNum}`}
                      courseTitle="ACCURATE ACADEMY · GD&T"
                      nextLessonHref={canAdvanceNext ? nextHref : undefined}
                      edgeToEdgeMobile
                    />

                    <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2 sm:hidden">
                      <div className="min-w-0">
                        <span className="block text-[11px] font-medium text-[#C81E2B]">
                          Chapter {chapterNum}
                        </span>
                        <p className="truncate text-xs font-semibold text-[#14161A]">{lesson.title}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileQuestionsOpen((prev) => !prev);
                            setMobileNotesOpen(false);
                          }}
                          aria-expanded={mobileQuestionsOpen}
                          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
                            mobileQuestionsOpen
                              ? 'border-[#C81E2B] bg-[#C81E2B] text-white'
                              : 'border-slate-200 bg-slate-50 text-[#14161A]'
                          }`}
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          <span>Ask</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMobileNotesOpen((prev) => !prev);
                            setMobileQuestionsOpen(false);
                          }}
                          aria-expanded={mobileNotesOpen}
                          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
                            mobileNotesOpen
                              ? 'border-[#C81E2B] bg-[#C81E2B] text-white'
                              : 'border-slate-200 bg-slate-50 text-[#14161A]'
                          }`}
                        >
                          <StickyNote className="h-3.5 w-3.5" />
                          <span>Notes</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPinVideo((prev) => !prev)}
                          aria-pressed={pinVideo}
                          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
                            pinVideo
                              ? 'border-[#C81E2B] bg-[#C81E2B] text-white'
                              : 'border-slate-200 bg-slate-50 text-[#4E5563]'
                          }`}
                        >
                          {pinVideo ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                          <span>{pinVideo ? 'Pinned' : 'Pin'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Collapsible Ask a Question Drawer */}
                  {mobileQuestionsOpen && (
                    <div
                      role="region"
                      aria-label="Ask a Question"
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setMobileQuestionsOpen(false);
                      }}
                      className="rounded-xl border border-slate-200 bg-white shadow-xs lg:hidden"
                    >
                      <div className="flex items-center justify-end border-b border-slate-100 px-3 py-1.5">
                        <button
                          type="button"
                          onClick={() => setMobileQuestionsOpen(false)}
                          aria-label="Close Ask a Question panel"
                          className="rounded p-1 text-[#6B7280] hover:bg-slate-100 hover:text-[#14161A]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <LessonQuestionPanel
                        variant="tab"
                        courseId={courseId}
                        lessonId={lesson.no}
                        lessonTitle={lesson.title}
                        activeLanguage={preferredLanguage}
                        videoAssetId={lesson.videoUrls?.[preferredLanguage] ?? lesson.videoUrl ?? null}
                        getCurrentPlaybackTime={() => currentPlaybackTimeRef.current}
                        onSeekToTimestamp={handleSeekToTimestamp}
                      />
                    </div>
                  )}

                  {/* Mobile Collapsible My Notes Drawer (under pinned video) */}
                  {mobileNotesOpen && (
                    <div
                      role="region"
                      aria-label="My Notes"
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setMobileNotesOpen(false);
                      }}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs lg:hidden"
                    >
                      <div className="mb-2.5 flex items-center justify-between border-b border-slate-200 pb-2">
                        <span className="text-xs font-semibold text-[#14161A]">
                          Take Notes While Watching
                        </span>
                        <button
                          type="button"
                          onClick={() => setMobileNotesOpen(false)}
                          aria-label="Close My Notes panel"
                          className="rounded p-1 text-[#6B7280] hover:bg-slate-100 hover:text-[#14161A] focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/20"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <LessonPersonalNotes
                        variant="panel"
                        lessonTitle={lesson.title}
                        activeLanguage={preferredLanguage}
                        getCurrentPlaybackTime={() => currentPlaybackTimeRef.current}
                        onSeekToTimestamp={handleSeekToTimestamp}
                        seekNotice={seekNotice}
                      />
                    </div>
                  )}

                  {/* Lecture Finished / Up Next Auto-Advance Banner */}
                  {lectureJustEnded && (
                    <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.75} />
                          <span className="text-xs font-semibold text-[#14161A]">
                            Lecture {lesson.no} completed
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#4E5563]">
                          {autoAdvanceSec !== null && nextHref
                            ? `Up next: ${nextLabel ?? `Chapter ${String(nextChapterNum).padStart(2, '0')}`} in ${autoAdvanceSec}s…`
                            : needsRatingBeforeAdvance
                            ? 'Select a 1–5 star rating below to unlock the next step.'
                            : gateAfterCurrent && !gatePassed
                            ? `Ready for Gate ${gateAfterCurrent.number} Exam.`
                            : allVideosCompleted
                            ? 'You have completed all video lectures in Unit 1.'
                            : 'Great job! Continue when ready.'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {autoAdvanceSec !== null && nextHref && (
                          <>
                            <button
                              type="button"
                              onClick={() => setAutoAdvanceSec(null)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-[#4E5563] hover:bg-slate-50"
                            >
                              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                              <span>Cancel</span>
                            </button>
                            <Link
                              href={nextHref}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14161A] px-3.5 text-xs font-medium text-white hover:bg-[#C81E2B]"
                            >
                              <span>Play next now</span>
                              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </Link>
                          </>
                        )}
                        {autoAdvanceSec === null && gateAfterCurrent && !gatePassed && !needsRatingBeforeAdvance && (
                          <button
                            type="button"
                            onClick={() => changeViewMode('gate')}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#C81E2B] px-3.5 text-xs font-medium text-white hover:bg-[#A81824]"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                            <span>Start Assessment {gateAfterCurrent.number}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Completion / Next-Step Bar */}
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-[#6B7280] tabular-nums">
                          Chapter {lesson.no} · {lesson.duration}
                        </span>
                        {(isWatched || quizSummary.passed) && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                            {quizSummary.passed ? 'Check passed' : 'Video completed'}
                          </span>
                        )}
                        {!isWatched && !isManager && chapterWatch.watchPct > 0 && (
                          <span className="text-[11px] font-mono text-[#6B7280] tabular-nums">
                            {chapterWatch.watchPct}% watched
                          </span>
                        )}
                      </div>
                      <h1 className="mt-1 truncate text-base sm:text-lg font-semibold text-[#14161A]">
                        {lesson.title}
                      </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!sidebarOpen) {
                            setSidebarOpen(true);
                            setSidebarPanel('questions');
                          } else {
                            setSidebarPanel((prev) => (prev === 'questions' ? 'content' : 'questions'));
                          }
                        }}
                        aria-pressed={sidebarOpen && sidebarPanel === 'questions'}
                        className={`hidden lg:inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/25 ${
                          sidebarOpen && sidebarPanel === 'questions'
                            ? 'border-[#C81E2B] bg-[#C81E2B] text-white'
                            : 'border-slate-200 bg-slate-50 text-[#14161A] hover:border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Ask a Question</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!sidebarOpen) {
                            setSidebarOpen(true);
                            setSidebarPanel('notes');
                          } else {
                            setSidebarPanel((prev) => (prev === 'notes' ? 'content' : 'notes'));
                          }
                        }}
                        aria-pressed={sidebarOpen && sidebarPanel === 'notes'}
                        className={`hidden lg:inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/25 ${
                          sidebarOpen && sidebarPanel === 'notes'
                            ? 'border-[#C81E2B] bg-[#C81E2B] text-white'
                            : 'border-slate-200 bg-slate-50 text-[#14161A] hover:border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <StickyNote className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>
                          {sidebarOpen && sidebarPanel === 'notes' ? 'Show Course Content' : 'My Notes'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => changeViewMode('test')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>
                          {quizSummary.passed ? 'Review quiz' : 'Practice Quiz'}
                        </span>
                      </button>

                      {gateAfterCurrent && !gatePassed ? (
                        needsRatingBeforeAdvance ? (
                          <button
                            type="button"
                            disabled
                            title="Rate this lesson (1-5 stars) below to unlock the Assessment"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3.5 text-xs font-medium text-[#6B7280] opacity-70 cursor-not-allowed"
                          >
                            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                            <span>Rate lesson to unlock Assessment {gateAfterCurrent.number}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => changeViewMode('gate')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#A81824]"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                            <span>Take Assessment {gateAfterCurrent.number} (15 Qs)</span>
                          </button>
                        )
                      ) : nextHref && nextLabel ? (
                        canAdvanceNext ? (
                          <Link
                            href={nextHref}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                          >
                            <span>{nextLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled
                            title={
                              isWatched
                                ? 'Select a 1-5 star rating below to unlock the next chapter'
                                : 'Finish watching this chapter video to unlock the next chapter'
                            }
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3.5 text-xs font-medium text-[#6B7280] opacity-70 cursor-not-allowed"
                          >
                            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                            <span>
                              {isWatched ? `Rate to unlock · ${nextLabel}` : nextLabel}
                            </span>
                          </button>
                        )
                      ) : gateAfterCurrent && gatePassed ? (
                        <Link
                          href={gateNextHref}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#15803D]"
                        >
                          <span>{gateNextLabel}</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  {/* Post-Lesson 5-Star Rating Feedback */}
                  {isWatched && (
                    <LessonRatingPrompt
                      chapterNo={lesson.no}
                      chapterTitle={lesson.title}
                      existingRating={chapterRating}
                      requireToAdvance={!isManager}
                      hasNextStep={Boolean(nextHref || gateAfterCurrent)}
                      onSubmit={(stars, comment) =>
                        submitLessonRating('gdt-fundamentals', chapterNum, stars, comment)
                      }
                    />
                  )}

                  {/* Mandatory Gate-Pass Notice at Topic Break */}
                  {gateAfterCurrent && (
                    <div
                      className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                        gatePassed
                          ? 'border-emerald-200 bg-emerald-50/70'
                          : 'border-rose-200 bg-rose-50/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <ShieldCheck
                            className={`h-4 w-4 shrink-0 ${
                              gatePassed ? 'text-emerald-600' : 'text-[#C81E2B]'
                            }`}
                            strokeWidth={1.5}
                          />
                          <span className="text-xs font-semibold text-[#14161A]">
                            {gateAfterCurrent.title}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#4E5563]">
                          {gatePassed
                            ? `Assessment ${gateAfterCurrent.number} cleared. Next topic section is unlocked.`
                            : `Mandatory 15-question assessment (${passPercentage}% required). Passing unlocks the next section.`}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => changeViewMode('gate')}
                        className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
                          gatePassed
                            ? 'border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50'
                            : 'bg-[#C81E2B] text-white hover:bg-[#A81824]'
                        }`}
                      >
                        <span>{gatePassed ? `Review Assessment ${gateAfterCurrent.number}` : `Start Assessment ${gateAfterCurrent.number}`}</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  )}

                  {/* Course Completion Banner (when all 8 video lectures are finished) */}
                  {allVideosCompleted && (
                    <div className="rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 to-white p-4 sm:p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                            <Trophy className="h-5 w-5" strokeWidth={1.75} />
                          </div>
                          <div className="min-w-0">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                              {allGatesPassed ? 'Course Completed' : 'All Lectures Completed'}
                            </span>
                            <h2 className="mt-0.5 text-sm sm:text-base font-semibold text-[#14161A]">
                              Unit 1: GD&amp;T Fundamentals ({completedVideosCount}/{totalVideoCount} lectures)
                            </h2>
                            <p className="mt-1 text-xs text-[#4E5563]">
                              {allGatesPassed
                                ? `All ${UNIT1_GATE_EXAMS.length} milestone assessments cleared and ${checksPassedCount}/${unit1Quizzes.length} practice quizzes passed.`
                                : `You have finished all ${totalVideoCount} video lectures. ${
                                    gateAfterCurrent && !gatePassed
                                      ? `Pass Assessment ${gateAfterCurrent.number} (${passPercentage}%) to finalize Unit 1.`
                                      : 'Complete any remaining milestone assessments to earn your certificate.'
                                  }`}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {allGatesPassed ? (
                            <Link
                              href={
                                role === 'learner'
                                  ? '/dashboard#certificates'
                                  : '/courses/gdt-fundamentals/quizzes'
                              }
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-medium text-white transition-colors hover:bg-emerald-800"
                            >
                              <Award className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>
                                {role === 'learner' ? 'View Certificate' : 'View Assessments'}
                              </span>
                            </Link>
                          ) : gateAfterCurrent && !gatePassed ? (
                            <button
                              type="button"
                              onClick={() => changeViewMode('gate')}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#A81824]"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                              <span>Take Final Assessment</span>
                            </button>
                          ) : (
                            <Link
                              href="/courses/gdt-fundamentals/quizzes"
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                              <span>Open Assessments</span>
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Udemy-style Underlined Lecture Tabs */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
                    <div className="border-b border-slate-200">
                      {referenceHeading && (
                        <p className="mb-3 text-sm font-semibold text-[#14161A]">{referenceHeading}</p>
                      )}
                      <div className="flex overflow-x-auto no-scrollbar gap-6" role="tablist">
                        {tabs.map((tab) => {
                          const isSelected = activeTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              role="tab"
                              aria-selected={isSelected}
                              onClick={() => setActiveTab(tab.id)}
                              className={`relative shrink-0 pb-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                                isSelected
                                  ? 'text-[#14161A] font-semibold'
                                  : 'text-[#6B7280] hover:text-[#14161A]'
                              }`}
                            >
                              <span>{tab.label}</span>
                              {isSelected && (
                                <motion.span
                                  layoutId="lesson-tab-underline"
                                  transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#C81E2B]"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div key={activeTab} className="pt-5 animate-panel-enter">
                      {tabs.find((t) => t.id === activeTab)?.content}
                    </div>
                  </div>
                </>
              ) : viewMode === 'test' ? (
                <ChapterQuiz
                  chapterNumber={chapterNum}
                  onBackToVideo={() => changeViewMode('lecture')}
                  prevHref={prevHref}
                  prevLabel={prevLabel}
                  nextHref={canAdvanceNext ? resolvedNextHref : undefined}
                  nextLabel={canAdvanceNext ? resolvedNextLabel : undefined}
                  onOpenGate={
                    gateAfterCurrent && !gatePassed && !needsRatingBeforeAdvance
                      ? () => changeViewMode('gate')
                      : undefined
                  }
                  gateButtonLabel={
                    gateAfterCurrent ? `Take Assessment ${gateAfterCurrent.number}` : undefined
                  }
                  showHubLink
                />
              ) : gateAfterCurrent ? (
                <GatePassQuiz
                  key={gateAfterCurrent.id}
                  exam={gateAfterCurrent}
                  onBackToLecture={() => changeViewMode('lecture')}
                  nextChapterHref={gateNextHref}
                  nextChapterLabel={gateNextLabel}
                />
              ) : null}
            </div>

            {/* Right Column: Udemy Course Content / My Notes Rail (4 cols, viewport-docked sticky) */}
            {sidebarOpen && (
              <div className="min-w-0 space-y-3 lg:col-span-4 lg:sticky lg:top-[76px]">
                <div
                  role="tablist"
                  aria-label="Lesson sidebar view"
                  className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sidebarPanel === 'content'}
                    onClick={() => setSidebarPanel('content')}
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/25 ${
                      sidebarPanel === 'content'
                        ? 'bg-white text-[#14161A] shadow-2xs'
                        : 'text-[#4E5563] hover:text-[#14161A]'
                    }`}
                  >
                    Content
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sidebarPanel === 'notes'}
                    onClick={() => setSidebarPanel('notes')}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/25 ${
                      sidebarPanel === 'notes'
                        ? 'bg-white text-[#C81E2B] shadow-2xs'
                        : 'text-[#4E5563] hover:text-[#14161A]'
                    }`}
                  >
                    <StickyNote className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Notes</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sidebarPanel === 'questions'}
                    onClick={() => setSidebarPanel('questions')}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/25 ${
                      sidebarPanel === 'questions'
                        ? 'bg-white text-[#C81E2B] shadow-2xs'
                        : 'text-[#4E5563] hover:text-[#14161A]'
                    }`}
                  >
                    <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Questions</span>
                  </button>
                </div>

                {sidebarPanel === 'content' ? (
                  <CourseSequenceCard
                    currentLesson={chapterNum}
                    activeMode={viewMode}
                    onSelectLecture={() => changeViewMode('lecture')}
                    onSelectTest={() => changeViewMode('test')}
                    onSelectGate={() => changeViewMode('gate')}
                    onClose={() => setSidebarOpen(false)}
                  />
                ) : sidebarPanel === 'notes' ? (
                  <div
                    role="tabpanel"
                    aria-label="My Notes"
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setSidebarPanel('content');
                    }}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
                  >
                    <LessonPersonalNotes
                      variant="panel"
                      lessonTitle={lesson.title}
                      activeLanguage={preferredLanguage}
                      getCurrentPlaybackTime={() => currentPlaybackTimeRef.current}
                      onSeekToTimestamp={handleSeekToTimestamp}
                      seekNotice={seekNotice}
                    />
                  </div>
                ) : (
                  <div
                    role="tabpanel"
                    aria-label="Ask a Question"
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setSidebarPanel('content');
                    }}
                    className="rounded-xl border border-slate-200 bg-white shadow-2xs"
                  >
                    <LessonQuestionPanel
                      variant="panel"
                      courseId={courseId}
                      lessonId={lesson.no}
                      lessonTitle={lesson.title}
                      activeLanguage={preferredLanguage}
                      videoAssetId={lesson.videoUrls?.[preferredLanguage] ?? lesson.videoUrl ?? null}
                      getCurrentPlaybackTime={() => currentPlaybackTimeRef.current}
                      onSeekToTimestamp={handleSeekToTimestamp}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Floating Udemy-style Reopen Course Content Tab (when collapsed on desktop) */}
      {currentUnlocked && !sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open Course content panel"
          className="hidden lg:inline-flex fixed right-0 top-36 z-30 items-center gap-2 rounded-l-lg border border-r-0 border-slate-300 bg-[#14161A] px-3 py-2.5 text-xs font-medium text-white shadow-lg transition-all hover:bg-[#C81E2B] hover:pr-4"
        >
          <PanelRightOpen className="h-4 w-4" strokeWidth={1.75} />
          <span>Course content</span>
        </button>
      )}
    </RequireLessonAuth>
  );
}

export default function LessonWorkspace(props: LessonWorkspaceProps) {
  return (
    <LmsShell>
      <Suspense fallback={<LessonWorkspaceSkeleton />}>
        <PersonalNotesProvider courseId={props.courseId} lessonId={props.lesson.no}>
          <LessonWorkspaceInner {...props} />
        </PersonalNotesProvider>
      </Suspense>
    </LmsShell>
  );
}
