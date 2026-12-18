'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useLearnerProgress } from '../lib/learner-progress';
import {
  getGateQuestions,
  getGateScoreSummary,
  type GatePassExam,
} from '../lib/unit1-quizzes';
import { Panel } from './LmsShell';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export default function GatePassQuiz({
  exam,
  nextChapterHref,
  nextChapterLabel,
  onBackToLecture,
  onNextGate,
  onPassed,
}: {
  exam: GatePassExam;
  nextChapterHref?: string;
  nextChapterLabel?: string;
  onBackToLecture?: () => void;
  onNextGate?: () => void;
  onPassed?: () => void;
}) {
  const {
    passPercentage,
    maxQuizAttempts,
    getGateAttempt,
    submitGateExam,
    retryGateAttempt,
    isGatePassed,
  } = useLearnerProgress();

  const attempt = getGateAttempt(exam.id);
  const alreadyPassed = isGatePassed('gdt-fundamentals', exam.id);
  const attemptsExhausted = !alreadyPassed && attempt.attemptsCount >= maxQuizAttempts;

  const [selected, setSelected] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  const topRef = useRef<HTMLDivElement>(null);
  const questionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const questions = useMemo(
    () => getGateQuestions(exam, attempt.attemptSeed),
    [exam, attempt.attemptSeed],
  );

  const summary = getGateScoreSummary(questions, selected, submitted, passPercentage);

  const scrollToQuestion = (qId: string) => {
    const el = questionRefs.current[qId];
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSelectOption = (qId: string, optionIndex: number) => {
    if (submitted) return;
    setSelected((prev) => ({ ...prev, [qId]: optionIndex }));
  };

  const handleSubmitExam = async () => {
    if (summary.answeredCount < summary.total || submitted) return;
    setGateError(null);
    const res = await submitGateExam(exam.id, selected);
    if (!res.ok) {
      setGateError(res.error || 'Unable to submit gate exam.');
      return;
    }
    const graded = getGateScoreSummary(questions, selected, true, passPercentage);
    setSubmitted(true);
    if (graded.passed) {
      onPassed?.();
    }
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleRetryExam = async () => {
    setGateError(null);
    const res = await retryGateAttempt(exam.id);
    if (!res.ok) {
      setGateError(res.error || 'Maximum quiz attempts reached.');
      return;
    }
    setSelected({});
    setSubmitted(false);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const displayAttemptNumber = submitted
    ? Math.max(1, attempt.attemptsCount)
    : attempt.attemptsCount + 1;

  return (
    <Panel className="p-4 sm:p-7">
      <div ref={topRef} className="scroll-mt-24">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {onBackToLecture && (
                <button
                  type="button"
                  onClick={onBackToLecture}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-[#4E5563] transition-colors hover:bg-slate-100 hover:text-[#14161A]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Back to lecture</span>
                </button>
              )}
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-[#C81E2B]">
                <ShieldCheck className="h-3 w-3" strokeWidth={1.5} />
                Mandatory milestone assessment
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-[#4E5563] tabular-nums">
                Attempt #{displayAttemptNumber}
              </span>
              {attempt.attemptSeed > 0 && !submitted && (
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#4E5563]">
                  <Shuffle className="h-3 w-3" strokeWidth={1.5} />
                  Questions reshuffled
                </span>
              )}
            </div>

            <h2 className="mt-2 text-lg sm:text-xl font-semibold tracking-tight text-[#14161A]">
              {exam.title}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#4E5563]">{exam.subtitle}</p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span
              className={`rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums ${
                alreadyPassed || summary.passed
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-[#14161A]'
              }`}
            >
              {alreadyPassed
                ? `Cleared · Best ${Math.max(attempt.bestScore, passPercentage)}%`
                : `Required: ≥ ${passPercentage}%`}
            </span>
            {attempt.firstAttemptScore !== null && (
              <span className="text-[11px] text-[#6B7280] tabular-nums">
                First attempt: {attempt.firstAttemptScore}%
              </span>
            )}
          </div>
        </div>

        {/* Result Banner (after submit) */}
        {submitted && (
          <div
            role="status"
            className={`mt-4 rounded-xl border p-4 text-xs leading-relaxed ${
              summary.passed
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {summary.passed ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" strokeWidth={1.75} />
                    <span>
                      Gate {exam.number} passed ({summary.correctCount}/{summary.total} · {summary.pct}%)
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.75} />
                    <span>
                      Score {summary.pct}% ({summary.correctCount}/{summary.total}) — {passPercentage}% required
                    </span>
                  </>
                )}
              </div>

              {summary.passed ? (
                <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 tabular-nums">
                  {attempt.passedOnFirstTry ? '+75 pts (1st-try bonus)' : '+50 pts'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleRetryExam}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#C81E2B] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#A81824]"
                >
                  <Shuffle className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Retry assessment (reshuffle questions)</span>
                </button>
              )}
            </div>

            <p className="mt-1.5">
              {summary.passed
                ? exam.unlocksChapter
                  ? `Chapter ${String(exam.unlocksChapter).padStart(2, '0')} is now unlocked.`
                  : 'All Unit 1 gate assessments are cleared.'
                : 'Review the explanations below and click Retry to get a newly shuffled question sequence (A/B/C/D options remain in fixed order).'}
            </p>
          </div>
        )}

        {/* Progress & Quick Jump Strip */}
        <div className="mt-4 border-b border-slate-100 pb-4">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#6B7280]">
            <span className="min-w-0 flex-1">
              {summary.total} questions · {passPercentage}% passing threshold (English)
            </span>
            <span className="shrink-0 font-mono font-medium text-[#14161A] tabular-nums">
              {summary.answeredCount}/{summary.total} answered
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full transition-[width,background-color] duration-200"
              style={{
                width: `${Math.round((summary.answeredCount / summary.total) * 100)}%`,
                backgroundColor: submitted
                  ? summary.passed
                    ? '#16A34A'
                    : '#C81E2B'
                  : '#14161A',
              }}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1">
            {questions.map((q, idx) => {
              const picked = selected[q.id];
              const isPicked = typeof picked === 'number';
              const isRight = submitted && picked === q.answerIndex;
              const isWrong = submitted && picked !== q.answerIndex;

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => scrollToQuestion(q.id)}
                  className={`h-6 min-w-[28px] rounded-md border px-1.5 font-mono text-[11px] font-medium transition-colors tabular-nums ${
                    isRight
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : isWrong
                      ? 'border-rose-200 bg-rose-50 text-[#C81E2B]'
                      : isPicked
                      ? 'border-[#14161A] bg-[#14161A] text-white'
                      : 'border-slate-200 bg-slate-50 text-[#6B7280] hover:border-slate-300 hover:text-[#14161A]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 15 Questions */}
      <div className="mt-6 space-y-6">
        {questions.map((q, idx) => {
          const picked = selected[q.id];
          const isCorrect = submitted && picked === q.answerIndex;

          return (
            <div
              key={q.id}
              ref={(el) => {
                questionRefs.current[q.id] = el;
              }}
              className={idx > 0 ? 'border-t border-slate-100 pt-5 space-y-3' : 'space-y-3'}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-sm font-semibold text-[#14161A] leading-snug">
                  <span className="font-mono text-xs text-[#6B7280] mr-1.5 tabular-nums">
                    {idx + 1}.
                  </span>
                  {q.prompt}
                </p>
                <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-[#6B7280] tabular-nums">
                  Ch {String(q.chapter).padStart(2, '0')}
                </span>
              </div>

              <div className="space-y-2">
                {q.options.map((option, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isRightOption = optIdx === q.answerIndex;

                  let cardClass =
                    'border-slate-200 bg-white hover:border-slate-300 text-[#4E5563]';
                  let badgeClass = 'text-[#6B7280] border-slate-300 bg-white';

                  if (submitted) {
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
                      key={`${q.id}-${OPTION_LETTERS[optIdx]}`}
                      type="button"
                      disabled={submitted}
                      onClick={() => handleSelectOption(q.id, optIdx)}
                      className={`flex w-full min-h-[42px] items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-xs sm:text-[13px] transition-colors ${cardClass}`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border font-mono text-[10px] font-semibold ${badgeClass}`}
                      >
                        {OPTION_LETTERS[optIdx]}
                      </span>
                      <span className="min-w-0 flex-1 leading-relaxed">{option}</span>
                    </button>
                  );
                })}
              </div>

              {submitted && (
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

      {gateError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-[#C81E2B]"
        >
          {gateError}
        </div>
      )}

      {/* Bottom Submit / Navigation Bar */}
      <div className="mt-6 border-t border-slate-200 pt-5 flex flex-wrap items-center justify-between gap-3">
        {!submitted ? (
          <>
            <span className="text-xs text-[#6B7280] tabular-nums">
              {attemptsExhausted
                ? `Maximum ${maxQuizAttempts} attempts reached. Contact an Admin to reset attempts.`
                : summary.answeredCount < summary.total
                ? `Answer all ${summary.total} questions to submit (${summary.total - summary.answeredCount} remaining)`
                : `All ${summary.total} questions answered`}
            </span>
            <button
              type="button"
              disabled={summary.answeredCount < summary.total || attemptsExhausted}
              onClick={handleSubmitExam}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C81E2B] px-5 text-xs font-medium text-white disabled:opacity-40 transition-colors hover:bg-[#A81824]"
            >
              <span>Submit Gate {exam.number} Exam</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={attemptsExhausted}
              onClick={handleRetryExam}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-[#14161A] disabled:opacity-40 transition-colors hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>
                {attemptsExhausted
                  ? `Limit reached (${maxQuizAttempts} max)`
                  : 'Retake with reshuffled questions'}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {alreadyPassed && nextChapterHref ? (
                <Link
                  href={nextChapterHref}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#15803D]"
                >
                  <span>{nextChapterLabel || 'Continue to next chapter'}</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              ) : !alreadyPassed && exam.unlocksChapter ? (
                <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3.5 text-xs font-medium text-[#6B7280]">
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Pass ≥ {passPercentage}% to unlock Ch {String(exam.unlocksChapter).padStart(2, '0')}</span>
                </span>
              ) : null}

              {onNextGate && (
                <button
                  type="button"
                  onClick={onNextGate}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                >
                  <span>Next assessment</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </Panel>
  );
}

