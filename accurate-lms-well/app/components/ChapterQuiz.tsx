'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ListChecks,
  PlayCircle,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useLearnerProgress } from '../lib/learner-progress';
import {
  getChapterScoreSummary,
  getUnit1Chapter,
  useUnit1QuizProgress,
} from '../lib/unit1-quizzes';
import { Panel } from './LmsShell';

type ChapterQuizProps = {
  chapterNumber: number;
  compact?: boolean;
  scrollableDesktop?: boolean;
  className?: string;
  nextHref?: string;
  nextLabel?: string;
  prevHref?: string;
  prevLabel?: string;
  onBackToVideo?: () => void;
  onPrevChapter?: () => void;
  onNextChapter?: () => void;
  onOpenGate?: () => void;
  gateButtonLabel?: string;
  showHubLink?: boolean;
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export default function ChapterQuiz({
  chapterNumber,
  compact = false,
  scrollableDesktop = false,
  className = '',
  nextHref,
  nextLabel,
  prevHref,
  prevLabel,
  onBackToVideo,
  onPrevChapter,
  onNextChapter,
  onOpenGate,
  gateButtonLabel,
  showHubLink = false,
}: ChapterQuizProps) {
  const chapter = getUnit1Chapter(chapterNumber);
  const { passPercentage, recordOptionalQuizResult } = useLearnerProgress();
  const { progress, selectOption, checkQuestion, checkAllAnswered, resetChapter } =
    useUnit1QuizProgress();

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const questionRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const scrollToQuestion = (questionNo: number) => {
    const container = scrollAreaRef.current;
    const target = questionRefs.current[questionNo];
    if (!container || !target) return;
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const nextTop = container.scrollTop + (targetRect.top - containerRect.top) - 8;
    container.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
  };

  const attempt = progress[chapter.chapter];
  const summary = getChapterScoreSummary(chapter, attempt, passPercentage);
  const uncheckedAnswered = summary.answeredCount - summary.checkedCount;

  useEffect(() => {
    if (summary.allChecked) {
      recordOptionalQuizResult(chapter.chapter, summary.passed, summary.allChecked);
    }
  }, [chapter.chapter, summary.passed, summary.allChecked, recordOptionalQuizResult]);

  return (
    <Panel
      className={`${
        scrollableDesktop
          ? 'p-4 sm:p-5 lg:flex lg:flex-col lg:min-h-0 lg:overflow-hidden'
          : compact
          ? 'p-4 sm:p-6'
          : 'p-5 sm:p-7'
      } ${className}`}
    >
      {/* Header & Progress */}
      <div className={scrollableDesktop ? 'lg:shrink-0' : undefined}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {onBackToVideo && (
                <button
                  type="button"
                  onClick={onBackToVideo}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-[#4E5563] transition-colors hover:bg-slate-100 hover:text-[#14161A]"
                >
                  <PlayCircle className="h-3.5 w-3.5 text-[#C81E2B]" strokeWidth={1.5} />
                  <span>Back to lecture</span>
                </button>
              )}
              <span className="text-xs font-medium text-[#C81E2B]">
                Chapter {String(chapter.chapter).padStart(2, '0')} · Practice Quiz
              </span>
            </div>
            <h3 className="mt-1.5 text-lg sm:text-xl font-semibold tracking-tight text-[#14161A]">
              {chapter.title}
            </h3>
            {!compact && (
              <p className="mt-1 text-xs sm:text-sm text-[#4E5563] leading-relaxed">
                {chapter.topicFocus}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums ${
                summary.allChecked
                  ? summary.passed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-[#C81E2B]'
                  : 'border-slate-200 bg-slate-50 text-[#4E5563]'
              }`}
            >
              {summary.allChecked
                ? `${summary.correctCount}/${summary.total} (${summary.pct}%)`
                : `${summary.checkedCount}/${summary.total} graded`}
            </span>

            {summary.checkedCount > 0 && (
              <button
                type="button"
                onClick={() => resetChapter(chapter.chapter)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#6B7280] transition-colors hover:bg-slate-50 hover:text-[#14161A]"
                aria-label={`Reset Chapter ${chapter.chapter} quiz`}
                title="Retake chapter check"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className={scrollableDesktop ? 'mt-3.5 lg:pb-3 lg:border-b lg:border-slate-100' : 'mt-4'}>
          <div className="flex items-center justify-between text-xs text-[#6B7280] mb-1.5">
            <span>
              {chapter.questions.length} questions · Non-blocking practice ({passPercentage}% target)
            </span>
            <span className="font-mono tabular-nums font-medium text-[#14161A]">
              {summary.checkedCount}/{summary.total}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full transition-[width,background-color] duration-200"
              style={{
                width: `${Math.round((summary.checkedCount / summary.total) * 100)}%`,
                backgroundColor: summary.allChecked
                  ? summary.passed
                    ? '#16A34A'
                    : '#C81E2B'
                  : '#14161A',
              }}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#6B7280]">Questions</span>
            <div className="flex items-center gap-1">
              {chapter.questions.map((q) => {
                const sel = attempt?.selected?.[q.no];
                const chk = Boolean(attempt?.checked?.[q.no]);
                const right = chk && sel === q.answerIndex;
                const wrong = chk && sel !== q.answerIndex;
                const picked = !chk && typeof sel === 'number';

                return (
                  <button
                    key={`jump-${q.no}`}
                    type="button"
                    onClick={() => scrollToQuestion(q.no)}
                    title={`Jump to Question ${q.no}`}
                    className={`h-6 min-w-[28px] rounded-md px-1.5 font-mono text-[11px] font-medium border transition-colors tabular-nums ${
                      right
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : wrong
                        ? 'border-rose-200 bg-rose-50 text-[#C81E2B]'
                        : picked
                        ? 'border-[#14161A] bg-[#14161A] text-white'
                        : 'border-slate-200 bg-slate-50 text-[#6B7280] hover:border-slate-300 hover:text-[#14161A]'
                    }`}
                  >
                    Q{q.no}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Questions List */}
      <div
        ref={scrollAreaRef}
        data-quiz-scroll={scrollableDesktop ? 'true' : undefined}
        className={
          scrollableDesktop
            ? 'mt-5 space-y-6 lg:mt-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:py-3.5 lg:pr-2 lg:-mr-1 quiz-scroll'
            : 'mt-6 space-y-6'
        }
      >
        {chapter.questions.map((q, qIdx) => {
          const selectedIdx = attempt?.selected?.[q.no];
          const isChecked = Boolean(attempt?.checked?.[q.no]);
          const hasSelection = typeof selectedIdx === 'number';
          const isCorrect = isChecked && selectedIdx === q.answerIndex;

          return (
            <div
              key={q.no}
              ref={(el) => {
                questionRefs.current[q.no] = el;
              }}
              className={qIdx > 0 ? 'border-t border-slate-100 pt-5 space-y-3' : 'space-y-3'}
            >
              <p className="text-sm font-semibold text-[#14161A] leading-snug">
                <span className="font-mono text-xs text-[#6B7280] mr-1.5 tabular-nums">{q.no}.</span>
                {q.prompt}
              </p>

              <div className="space-y-2">
                {q.options.map((option, optIdx) => {
                  const isPicked = selectedIdx === optIdx;
                  const isRightOption = optIdx === q.answerIndex;

                  let cardClass =
                    'border-slate-200 bg-white hover:border-slate-300 text-[#4E5563]';
                  let badgeClass = 'text-[#6B7280] border-slate-300 bg-white';

                  if (isChecked) {
                    if (isRightOption) {
                      cardClass = 'border-emerald-300 bg-emerald-50/70 font-medium text-emerald-950';
                      badgeClass = 'bg-emerald-600 text-white border-emerald-600';
                    } else if (isPicked && !isRightOption) {
                      cardClass = 'border-rose-300 bg-rose-50/70 font-medium text-rose-950';
                      badgeClass = 'bg-[#C81E2B] text-white border-[#C81E2B]';
                    } else {
                      cardClass = 'border-slate-200/70 bg-slate-50/60 text-[#6B7280]';
                    }
                  } else if (isPicked) {
                    cardClass = 'border-[#14161A] bg-slate-50 font-medium text-[#14161A]';
                    badgeClass = 'bg-[#14161A] text-white border-[#14161A]';
                  }

                  return (
                    <button
                      key={`${q.no}-${OPTION_LETTERS[optIdx]}`}
                      type="button"
                      disabled={isChecked}
                      onClick={() => selectOption(chapter.chapter, q.no, optIdx)}
                      className={`flex w-full min-h-[42px] items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-xs sm:text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-[#C81E2B] ${cardClass}`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border font-mono text-[10px] font-semibold transition-colors ${badgeClass}`}
                      >
                        {OPTION_LETTERS[optIdx]}
                      </span>
                      <span className="min-w-0 flex-1 leading-relaxed">{option}</span>
                    </button>
                  );
                })}
              </div>

              {!isChecked ? (
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => checkQuestion(chapter.chapter, q.no)}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white disabled:opacity-40 transition-colors hover:bg-[#C81E2B]"
                >
                  Check answer
                </button>
              ) : (
                <div
                  role="status"
                  className={`rounded-lg border p-3.5 text-xs leading-relaxed ${
                    isCorrect
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : 'bg-rose-50 text-rose-900 border-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.5} />
                        <span>Correct ({OPTION_LETTERS[q.answerIndex]})</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4 shrink-0 text-[#C81E2B]" strokeWidth={1.5} />
                        <span>Incorrect. Correct answer: {OPTION_LETTERS[q.answerIndex]}</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-xs opacity-90">{q.explanation}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Batch Check */}
      {uncheckedAnswered > 1 && (
        <div className={scrollableDesktop ? 'mt-4 lg:mt-0 lg:shrink-0 lg:pt-3 lg:border-t lg:border-slate-100' : 'mt-5'}>
          <button
            type="button"
            onClick={() => checkAllAnswered(chapter.chapter)}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#C81E2B] px-5 text-xs font-medium text-white transition-colors hover:bg-[#A81824]"
          >
            <ListChecks className="h-4 w-4" strokeWidth={1.5} />
            <span>Grade all {uncheckedAnswered} selected answers</span>
          </button>
        </div>
      )}

      {/* Summary & Udemy Chapter Stepper */}
      <div className="mt-6 border-t border-slate-200 pt-5 space-y-3">
        {summary.allChecked ? (
          <div className="space-y-3">
            <div
              className={`rounded-lg border p-4 text-xs leading-relaxed ${
                summary.passed
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      summary.passed ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                    strokeWidth={1.5}
                  />
                  {summary.passed
                    ? `Chapter ${String(chapter.chapter).padStart(2, '0')} quiz passed`
                    : `Score: ${summary.correctCount}/${summary.total} (${summary.pct}%)`}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {summary.correctCount}/{summary.total} ({summary.pct}%)
                </span>
              </div>
              <p className="mt-1.5">
                {summary.passed
                  ? `You met the ≥ ${passPercentage}% passing target for this chapter.`
                  : `Target is ${passPercentage}%. You can retry anytime to improve your score.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {prevHref && prevLabel && (
                  <Link
                    href={prevHref}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#4E5563] transition-colors hover:bg-slate-50 hover:text-[#14161A]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{prevLabel}</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => resetChapter(chapter.chapter)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#14161A] transition-colors hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Retake check</span>
                </button>
              </div>

              {nextHref ? (
                <Link
                  href={nextHref}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#15803D]"
                >
                  <span>{nextLabel || 'Continue to next chapter'}</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              ) : onOpenGate ? (
                <button
                  type="button"
                  onClick={onOpenGate}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#A81824]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{gateButtonLabel || 'Take Gate Exam'}</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              ) : null}

              {onNextChapter && (
                <button
                  type="button"
                  onClick={onNextChapter}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                >
                  <span>Next chapter check</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              {prevHref && prevLabel && (
                <Link
                  href={prevHref}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-[#4E5563] transition-colors hover:bg-slate-50 hover:text-[#14161A]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{prevLabel}</span>
                </Link>
              )}
              <span className="text-[#6B7280]">
                Optional practice check · ≥ {passPercentage}% target
              </span>
            </div>

            {nextHref ? (
              <Link
                href={nextHref}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
              >
                <span>{nextLabel || 'Next chapter'}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            ) : onOpenGate ? (
              <button
                type="button"
                onClick={onOpenGate}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-xs font-medium text-[#C81E2B] transition-colors hover:bg-rose-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{gateButtonLabel || 'Take Gate Exam'}</span>
              </button>
            ) : null}
          </div>
        )}

        {(onPrevChapter || (onNextChapter && !summary.allChecked)) && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={!onPrevChapter}
              onClick={onPrevChapter}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#14161A] disabled:opacity-40 transition-colors hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} /> Previous check
            </button>
            <button
              type="button"
              disabled={!onNextChapter}
              onClick={onNextChapter}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#14161A] disabled:opacity-40 transition-colors hover:bg-slate-50"
            >
              Next check <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        )}

        {showHubLink && (
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-[#6B7280]">View all milestone assessments &amp; chapter quizzes</span>
            <Link
              href="/courses/gdt-fundamentals/quizzes"
              className="inline-flex items-center gap-1 font-medium text-[#C81E2B] hover:underline"
            >
              <span>Open assessments hub</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        )}
      </div>
    </Panel>
  );
}
