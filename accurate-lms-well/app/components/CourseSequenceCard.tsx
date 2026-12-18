'use client';

import Link from 'next/link';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Lock,
  PlayCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { getCourse } from '../lib/data';
import { useLearnerProgress } from '../lib/learner-progress';
import {
  UNIT1_GATE_EXAMS,
  UNIT1_SYLLABUS_SECTIONS,
  getChapterScoreSummary,
  getGateExamById,
  unit1Quizzes,
  useUnit1QuizProgress,
} from '../lib/unit1-quizzes';

function parseDurationMinutes(raw: string): number {
  const minMatch = raw.match(/(\d+)\s*min/i);
  if (minMatch) return Number(minMatch[1]);
  const colonMatch = raw.match(/(\d+):(\d+)/);
  if (colonMatch) {
    return Math.max(1, Math.round(Number(colonMatch[1]) + Number(colonMatch[2]) / 60));
  }
  return 0;
}

export default function CourseSequenceCard({
  currentLesson,
  activeMode = 'lecture',
  onSelectLecture,
  onSelectTest,
  onSelectGate,
  onClose,
  className = '',
}: {
  currentLesson: number;
  activeMode?: 'lecture' | 'test' | 'gate';
  onSelectLecture?: () => void;
  onSelectTest?: () => void;
  onSelectGate?: () => void;
  onClose?: () => void;
  className?: string;
}) {
  const gdtCourse = getCourse('gdt-fundamentals');
  const chapters = useMemo(() => gdtCourse?.lessons ?? [], [gdtCourse?.lessons]);
  const { role } = useAuth();
  const {
    passPercentage,
    getChapterProgress,
    isChapterUnlocked,
    isChapterCompleted,
    setChapterCompleted,
    isGatePassed,
  } = useLearnerProgress();
  const { progress } = useUnit1QuizProgress();

  const activeSectionId = useMemo(() => {
    const found = UNIT1_SYLLABUS_SECTIONS.find((sec) =>
      sec.chapters.includes(currentLesson),
    );
    return found?.id ?? 'sec-1';
  }, [currentLesson]);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    'sec-1': true,
    'sec-2': true,
    'sec-3': true,
  });

  // Ensure the section containing the current chapter is expanded on navigation
  useEffect(() => {
    setOpenSections((prev) => (prev[activeSectionId] ? prev : { ...prev, [activeSectionId]: true }));
  }, [activeSectionId]);

  // Auto-scroll the active lecture row into view inside the sidebar scroll container
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = scrollContainerRef.current;
    const activeEl = activeItemRef.current;
    if (!container || !activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const isAbove = activeRect.top < containerRect.top + 8;
    const isBelow = activeRect.bottom > containerRect.bottom - 8;

    if (isAbove || isBelow) {
      activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [currentLesson, activeMode]);

  const videoChapters = useMemo(
    () => chapters.filter((ch) => Boolean(ch.videoUrl)),
    [chapters],
  );
  const completedVideosCount = videoChapters.filter((ch) =>
    isChapterCompleted('gdt-fundamentals', Number(ch.no)),
  ).length;
  const allVideosCompleted =
    videoChapters.length > 0 && completedVideosCount >= videoChapters.length;
  const allGatesPassed = UNIT1_GATE_EXAMS.every((g) =>
    isGatePassed('gdt-fundamentals', g.id),
  );
  const passedChecksCount = unit1Quizzes.filter(
    (ch) => getChapterScoreSummary(ch, progress[ch.chapter], passPercentage).passed,
  ).length;

  const toggleSection = (secId: string) => {
    setOpenSections((prev) => ({ ...prev, [secId]: !prev[secId] }));
  };

  return (
    <aside
      aria-label="Course content"
      className={`flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden lg:max-h-[calc(100vh-5.75rem)] ${className}`}
    >
      {/* Sticky Udemy-style Sidebar Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#14161A]">Course content</h3>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#4E5563] tabular-nums">
              {completedVideosCount}/{videoChapters.length}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#6B7280] tabular-nums">
            {passedChecksCount}/{unit1Quizzes.length} quizzes passed
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Course content panel"
            title="Close panel"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#4E5563] transition-colors hover:bg-slate-100 hover:text-[#14161A]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Scrollable Curriculum Sections */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-200 quiz-scroll"
      >
        {UNIT1_SYLLABUS_SECTIONS.map((section) => {
          const isOpen = openSections[section.id] ?? true;
          const sectionLessons = chapters.filter((ch) =>
            section.chapters.includes(Number(ch.no)),
          );
          const gateExam = getGateExamById(section.gateId);
          const gateCleared = gateExam ? isGatePassed('gdt-fundamentals', gateExam.id) : false;
          const gateUnlocked =
            role === 'admin' || role === 'tutor' ||
            (gateExam
              ? isChapterCompleted('gdt-fundamentals', gateExam.afterChapter) ||
                isChapterUnlocked('gdt-fundamentals', gateExam.afterChapter, role)
              : false);
          const isGateActive =
            Boolean(gateExam) &&
            activeMode === 'gate' &&
            section.chapters.includes(currentLesson);
          const sectionWatchedCount = sectionLessons.filter((ch) =>
            isChapterCompleted('gdt-fundamentals', Number(ch.no)),
          ).length;
          const sectionVideoLessons = sectionLessons.filter((ch) => Boolean(ch.videoUrl));
          const sectionVideosDone =
            sectionVideoLessons.length > 0 &&
            sectionVideoLessons.every((ch) =>
              isChapterCompleted('gdt-fundamentals', Number(ch.no)),
            );
          const isSectionCleared = sectionVideosDone && (!gateExam || gateCleared);
          const sectionTotalMinutes = sectionLessons.reduce(
            (sum, ch) => sum + parseDurationMinutes(ch.duration),
            0,
          );

          return (
            <div key={section.id}>
              {/* Section Accordion Header */}
              <button
                type="button"
                onClick={() => toggleSection(section.id)}
                aria-expanded={isOpen}
                className={`flex w-full items-start justify-between gap-2 px-4 py-3 text-left transition-colors ${
                  isSectionCleared
                    ? 'bg-emerald-50/90 hover:bg-emerald-100/70'
                    : 'bg-slate-50/95 hover:bg-slate-100/80'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {isSectionCleared && (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`block text-[12px] font-semibold leading-snug ${
                        isSectionCleared ? 'text-emerald-950' : 'text-[#14161A]'
                      }`}
                    >
                      {section.sectionLabel}: {section.title}
                    </span>
                  </div>
                  <span
                    className={`mt-1 block font-mono text-[11px] tabular-nums ${
                      isSectionCleared ? 'text-emerald-700' : 'text-[#6B7280]'
                    }`}
                  >
                    {sectionWatchedCount} / {sectionLessons.length}
                    {sectionTotalMinutes > 0 ? ` | ${sectionTotalMinutes}min` : ''}
                    {isSectionCleared ? ' · Cleared' : ''}
                  </span>
                </div>
                <ChevronDown
                  className={`mt-0.5 h-4 w-4 shrink-0 transition-transform duration-200 ${
                    isSectionCleared ? 'text-emerald-700' : 'text-[#4E5563]'
                  } ${isOpen ? 'rotate-0' : '-rotate-90'}`}
                  strokeWidth={1.75}
                />
              </button>

              <div
                aria-hidden={!isOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-precision ${
                  isOpen
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="divide-y divide-slate-100 border-t border-slate-200">
                    {sectionLessons.map((ch) => {
                      const chNum = Number(ch.no);
                      const isCurrent = chNum === currentLesson;
                      const hasVideo = Boolean(ch.videoUrl);
                      const unlocked = isChapterUnlocked('gdt-fundamentals', chNum, role);
                      const videoDone = isChapterCompleted('gdt-fundamentals', chNum);
                      const chWatch = getChapterProgress('gdt-fundamentals', chNum);
                      const canMarkComplete =
                        role === 'admin' || role === 'tutor' ||
                        videoDone ||
                        chWatch.watchPct >= 100 ||
                        (chWatch.duration > 0 && chWatch.maxWatchedTime >= chWatch.duration - 0.5);
                      const quizMeta = unit1Quizzes.find((q) => q.chapter === chNum);
                      const summary = quizMeta
                        ? getChapterScoreSummary(quizMeta, progress[chNum], passPercentage)
                        : null;
                      const isLectureActive = isCurrent && activeMode === 'lecture';
                      const isTestActive = isCurrent && activeMode === 'test';
                      const isRowLocked = !hasVideo || !unlocked;

                      return (
                        <div
                          key={ch.no}
                          ref={isCurrent ? activeItemRef : undefined}
                          data-current={isCurrent ? 'true' : undefined}
                          className={`relative px-4 py-3 transition-colors ${
                            isCurrent
                              ? 'bg-slate-100/90'
                              : isRowLocked
                              ? 'bg-slate-50/50'
                              : 'bg-white hover:bg-slate-50/80'
                          }`}
                        >
                          {isCurrent && (
                            <span
                              className="absolute inset-y-0 left-0 w-[3px] bg-[#C81E2B]"
                              aria-hidden="true"
                            />
                          )}

                          <div className="flex items-start gap-3">
                            {/* Udemy-style Interactive Completion Checkbox */}
                            {!isRowLocked ? (
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={videoDone}
                                disabled={!canMarkComplete}
                                aria-label={
                                  videoDone
                                    ? `Mark lecture ${ch.no}. ${ch.title} as incomplete`
                                    : canMarkComplete
                                    ? `Mark lecture ${ch.no}. ${ch.title} as complete`
                                    : `Watch 100% of ${ch.no}. ${ch.title} to mark complete`
                                }
                                title={
                                  videoDone
                                    ? 'Completed (click to unmark)'
                                    : canMarkComplete
                                    ? 'Mark as complete'
                                    : 'Watch 100% of this video to mark complete'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!canMarkComplete) return;
                                  setChapterCompleted('gdt-fundamentals', chNum, !videoDone);
                                }}
                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                                  videoDone
                                    ? 'border-[#14161A] bg-[#14161A] text-white hover:border-[#C81E2B] hover:bg-[#C81E2B]'
                                    : canMarkComplete
                                    ? 'border-slate-400 bg-white text-transparent hover:border-[#14161A]'
                                    : 'border-slate-300 bg-slate-100 text-transparent cursor-not-allowed opacity-60'
                                }`}
                              >
                                <Check className="h-3 w-3" strokeWidth={2.5} />
                              </button>
                            ) : (
                              <span
                                aria-hidden="true"
                                className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border border-slate-200 bg-slate-100 text-[#9CA3AF] cursor-not-allowed"
                              >
                                <Lock className="h-2.5 w-2.5" strokeWidth={2} />
                              </span>
                            )}

                            {/* Lecture Navigation / Metadata */}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  {!isRowLocked ? (
                                    isCurrent && onSelectLecture ? (
                                      <button
                                        type="button"
                                        onClick={onSelectLecture}
                                        className="block w-full text-left"
                                      >
                                        <p
                                          className={`text-xs leading-snug ${
                                            isLectureActive
                                              ? 'font-semibold text-[#C81E2B]'
                                              : 'font-semibold text-[#14161A]'
                                          }`}
                                        >
                                          <span className="font-mono tabular-nums mr-1">
                                            {ch.no}.
                                          </span>
                                          {ch.title}
                                        </p>
                                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#6B7280] tabular-nums">
                                          <PlayCircle
                                            className={`h-3.5 w-3.5 ${
                                              isLectureActive ? 'text-[#C81E2B]' : 'text-[#6B7280]'
                                            }`}
                                            strokeWidth={1.75}
                                          />
                                          <span>{ch.duration}</span>
                                        </div>
                                      </button>
                                    ) : (
                                      <Link
                                        href={`/courses/gdt-fundamentals/lesson/${ch.no}`}
                                        className="block w-full text-left group"
                                      >
                                        <p className="text-xs font-medium leading-snug text-[#14161A] group-hover:text-[#C81E2B] transition-colors">
                                          <span className="font-mono tabular-nums mr-1 text-[#6B7280]">
                                            {ch.no}.
                                          </span>
                                          {ch.title}
                                        </p>
                                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#6B7280] tabular-nums">
                                          <PlayCircle
                                            className="h-3.5 w-3.5 text-[#6B7280] group-hover:text-[#C81E2B] transition-colors"
                                            strokeWidth={1.5}
                                          />
                                          <span>{ch.duration}</span>
                                        </div>
                                      </Link>
                                    )
                                  ) : (
                                    <div
                                      aria-disabled="true"
                                      className="opacity-55 cursor-not-allowed select-none"
                                    >
                                      <p className="text-xs font-medium leading-snug text-[#4E5563]">
                                        <span className="font-mono tabular-nums mr-1">{ch.no}.</span>
                                        {ch.title}
                                      </p>
                                      <p className="mt-1 text-[11px] text-[#6B7280]">
                                        {!hasVideo
                                          ? 'Video upcoming'
                                          : `Complete Ch ${String(chNum - 1).padStart(2, '0')} to unlock`}
                                      </p>
                                    </div>
                                  )}
                                </div>

                                {videoDone && (
                                  <CheckCircle2
                                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                                    strokeWidth={2}
                                    aria-label="Video completed"
                                  />
                                )}
                              </div>

                              {/* Optional Chapter Check Sub-Action */}
                              {quizMeta && (
                                <div className="mt-2">
                                  {!unlocked ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-[#6B7280] opacity-60 cursor-not-allowed">
                                      <Lock className="h-3 w-3" strokeWidth={1.5} />
                                      <span>Quiz locked</span>
                                    </span>
                                  ) : isCurrent && onSelectTest ? (
                                    <button
                                      type="button"
                                      onClick={onSelectTest}
                                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                        isTestActive
                                          ? 'border-[#C81E2B] bg-rose-50 text-[#C81E2B]'
                                          : summary?.passed
                                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70'
                                          : 'border-slate-200 bg-white text-[#4E5563] hover:border-slate-300 hover:text-[#14161A]'
                                      }`}
                                    >
                                      <ClipboardCheck className="h-3 w-3" strokeWidth={1.5} />
                                      <span>
                                        {summary?.passed
                                          ? `Quiz passed (${summary.correctCount}/${summary.total})`
                                          : summary?.allChecked
                                          ? `Retry quiz (${summary.correctCount}/${summary.total})`
                                          : `Practice Quiz (${quizMeta.questions.length} Qs)`}
                                      </span>
                                    </button>
                                  ) : (
                                    <Link
                                      href={
                                        hasVideo
                                          ? `/courses/gdt-fundamentals/lesson/${ch.no}?mode=test`
                                          : `/courses/gdt-fundamentals/quizzes/?chapter=${chNum}`
                                      }
                                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                        summary?.passed
                                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70'
                                          : 'border-slate-200 bg-white text-[#4E5563] hover:border-slate-300 hover:text-[#14161A]'
                                      }`}
                                    >
                                      <ClipboardCheck className="h-3 w-3" strokeWidth={1.5} />
                                      <span>
                                        {summary?.passed
                                          ? `Quiz passed (${summary.correctCount}/${summary.total})`
                                          : summary?.allChecked
                                          ? `Retry quiz (${summary.correctCount}/${summary.total})`
                                          : `Practice Quiz (${quizMeta.questions.length} Qs)`}
                                      </span>
                                    </Link>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Mandatory Gate-Pass Checkpoint at Section Break */}
                    {gateExam && (
                      <div
                        className={`px-4 py-2.5 ${
                          gateCleared
                            ? 'bg-emerald-50/60'
                            : isGateActive
                            ? 'bg-rose-50/70'
                            : 'bg-slate-50/80'
                        }`}
                      >
                        {section.chapters.includes(currentLesson) &&
                        currentLesson === gateExam.afterChapter &&
                        onSelectGate ? (
                          <button
                            type="button"
                            onClick={onSelectGate}
                            className="flex w-full items-center justify-between gap-2 text-left"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <ShieldCheck
                                className={`h-4 w-4 shrink-0 ${
                                  gateCleared ? 'text-emerald-600' : 'text-[#C81E2B]'
                                }`}
                                strokeWidth={1.5}
                              />
                              <span className="truncate text-xs font-semibold text-[#14161A]">
                                {gateExam.title}
                              </span>
                            </span>
                            <span
                              className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium ${
                                gateCleared
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-[#C81E2B] text-white'
                              }`}
                            >
                              {gateCleared ? 'Cleared' : '15 Qs · Assessment'}
                            </span>
                          </button>
                        ) : gateUnlocked ? (
                          <Link
                            href={`/courses/gdt-fundamentals/quizzes/?gate=${gateExam.id}`}
                            className="flex w-full items-center justify-between gap-2 text-left group"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <ShieldCheck
                                className={`h-4 w-4 shrink-0 ${
                                  gateCleared ? 'text-emerald-600' : 'text-[#C81E2B]'
                                }`}
                                strokeWidth={1.5}
                              />
                              <span className="truncate text-xs font-semibold text-[#14161A] group-hover:text-[#C81E2B] transition-colors">
                                {gateExam.title}
                              </span>
                            </span>
                            <span
                              className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium ${
                                gateCleared
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'border border-rose-200 bg-rose-50 text-[#C81E2B]'
                              }`}
                            >
                              {gateCleared ? 'Cleared' : '15 Qs · Assessment'}
                            </span>
                          </Link>
                        ) : (
                          <div className="flex items-center justify-between gap-2 opacity-50 cursor-not-allowed">
                            <span className="flex items-center gap-2 min-w-0">
                              <Lock className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" strokeWidth={1.5} />
                              <span className="truncate text-xs font-medium text-[#4E5563]">
                                {gateExam.title}
                              </span>
                            </span>
                            <span className="shrink-0 text-[10px] font-medium text-[#6B7280]">
                              15 Qs
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Course Finish Footer */}
      {allVideosCompleted && (
        <div className="shrink-0 border-t border-emerald-200 bg-emerald-50/70 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Award className="h-4 w-4 shrink-0 text-emerald-700" strokeWidth={1.75} />
              <span className="truncate text-xs font-semibold text-emerald-900">
                {allGatesPassed ? 'Course & Gates Complete' : 'All 8 Lectures Completed'}
              </span>
            </div>
            <Link
              href={
                role === 'learner'
                  ? '/dashboard#certificates'
                  : '/courses/gdt-fundamentals/quizzes'
              }
              className="shrink-0 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-emerald-800"
            >
              {role === 'learner' ? 'Certificate' : 'Assessments'}
            </Link>
          </div>
        </div>
      )}
    </aside>
  );
}
