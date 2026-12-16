'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, ClipboardCheck, Play, ShieldCheck } from 'lucide-react';
import ChapterQuiz from '../../../components/ChapterQuiz';
import GatePassQuiz from '../../../components/GatePassQuiz';
import RequireLessonAuth from '../../../components/RequireLessonAuth';
import { QuizWorkspaceSkeleton } from '../../../components/Skeletons';
import SmartBackLink from '../../../components/SmartBackLink';
import LmsShell from '../../../components/LmsShell';
import { useLearnerProgress } from '../../../lib/learner-progress';
import {
  UNIT1_GATE_EXAMS,
  getChapterScoreSummary,
  getUnit1Chapter,
  unit1Quizzes,
  useUnit1QuizProgress,
} from '../../../lib/unit1-quizzes';

type AssessmentTab = 'gates' | 'checks';

function QuizzesWorkspace() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialGateParam = searchParams.get('gate');
  const rawChapter = Number(searchParams.get('chapter') || '1');
  const initialChapter =
    Number.isInteger(rawChapter) && rawChapter >= 1 && rawChapter <= unit1Quizzes.length
      ? rawChapter
      : 1;

  const [tab, setTab] = useState<AssessmentTab>(
    initialGateParam || !searchParams.get('chapter') ? 'gates' : 'checks',
  );
  const [activeGateId, setActiveGateId] = useState<string>(
    UNIT1_GATE_EXAMS.some((g) => g.id === initialGateParam) ? initialGateParam! : 'gate-1',
  );
  const [activeChapter, setActiveChapter] = useState<number>(initialChapter);

  const mobileTabsRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const { progress } = useUnit1QuizProgress();
  const { passPercentage, isGatePassed, totalLeaderboardPoints } = useLearnerProgress();

  useEffect(() => {
    const gateParam = searchParams.get('gate');
    const chParam = Number(searchParams.get('chapter') || '0');
    if (gateParam && UNIT1_GATE_EXAMS.some((g) => g.id === gateParam)) {
      setTab('gates');
      setActiveGateId(gateParam);
    } else if (Number.isInteger(chParam) && chParam >= 1 && chParam <= unit1Quizzes.length) {
      setTab('checks');
      setActiveChapter(chParam);
    }
  }, [searchParams]);

  useEffect(() => {
    const container = mobileTabsRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLButtonElement>(
      `[data-chapter-tab="${activeChapter}"]`,
    );
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'center' });
    }
  }, [activeChapter]);

  const selectGate = (gateId: string) => {
    setTab('gates');
    setActiveGateId(gateId);
    router.replace(`/courses/gdt-fundamentals/quizzes/?gate=${gateId}`, { scroll: false });
  };

  const selectChapter = (chapterNum: number) => {
    setTab('checks');
    setActiveChapter(chapterNum);
    router.replace(`/courses/gdt-fundamentals/quizzes/?chapter=${chapterNum}`, { scroll: false });
  };

  const activeGateIdx = Math.max(
    0,
    UNIT1_GATE_EXAMS.findIndex((g) => g.id === activeGateId),
  );
  const activeGate = UNIT1_GATE_EXAMS[activeGateIdx] ?? UNIT1_GATE_EXAMS[0];
  const chapterData = getUnit1Chapter(activeChapter);

  let passedChapters = 0;
  let totalQuestions = 0;
  let totalCorrect = 0;
  let totalGraded = 0;

  for (const ch of unit1Quizzes) {
    const summary = getChapterScoreSummary(ch, progress[ch.chapter], passPercentage);
    totalQuestions += summary.total;
    totalCorrect += summary.correctCount;
    totalGraded += summary.checkedCount;
    if (summary.passed) passedChapters += 1;
  }

  const gatesClearedCount = UNIT1_GATE_EXAMS.filter((g) =>
    isGatePassed('gdt-fundamentals', g.id),
  ).length;
  const accuracyPct = totalGraded > 0 ? Math.round((totalCorrect / totalGraded) * 100) : 0;

  return (
    <>
      <section className="border-b border-slate-200/90 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8">
          <SmartBackLink
            fallbackHref="/courses/gdt-fundamentals"
            fallbackLabel="Back to GD&T Fundamentals"
          />

          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
            <div className="min-w-0 lg:col-span-7">
              <span className="font-mono text-xs font-medium text-[#C81E2B]">Unit 1 assessments</span>
              <h1 className="mt-1.5 text-2xl sm:text-[28px] font-semibold tracking-[-0.015em] text-[#14161A]">
                Gate-pass exams and chapter checks
              </h1>
              <p className="mt-2 text-sm text-[#4E5563] max-w-2xl">
                Pass the 15-question Gate-Pass exams (≥ {passPercentage}%) to unlock new sections. Optional chapter checks award leaderboard points.
              </p>

              {/* Two-Tier Switcher */}
              <div className="mt-5 inline-flex flex-wrap rounded-lg border border-slate-200/90 bg-[#F5F6F8] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => selectGate(activeGate.id)}
                  className={`relative inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-medium transition-colors ${
                    tab === 'gates'
                      ? 'text-white'
                      : 'text-[#4E5563] hover:text-[#14161A]'
                  }`}
                >
                  {tab === 'gates' && (
                    <motion.span
                      layoutId="assessment-mode-pill"
                      transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 rounded-md bg-[#14161A]"
                      aria-hidden="true"
                    />
                  )}
                  <ShieldCheck className="relative z-10 h-3.5 w-3.5" strokeWidth={1.5} />
                  <span className="relative z-10">Mandatory Gate-Pass Exams ({UNIT1_GATE_EXAMS.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectChapter(activeChapter)}
                  className={`relative inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-medium transition-colors ${
                    tab === 'checks'
                      ? 'text-white'
                      : 'text-[#4E5563] hover:text-[#14161A]'
                  }`}
                >
                  {tab === 'checks' && (
                    <motion.span
                      layoutId="assessment-mode-pill"
                      transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 rounded-md bg-[#14161A]"
                      aria-hidden="true"
                    />
                  )}
                  <ClipboardCheck className="relative z-10 h-3.5 w-3.5" strokeWidth={1.5} />
                  <span className="relative z-10">Optional Chapter Checks ({unit1Quizzes.length})</span>
                </button>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-5">
              <div className="rounded-xl border border-slate-200/90 bg-[#F5F6F8] p-4 sm:p-5">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg border border-slate-200/90 bg-white p-3">
                    <p className="font-mono text-lg font-semibold text-[#14161A] tabular-nums">
                      {gatesClearedCount}/{UNIT1_GATE_EXAMS.length}
                    </p>
                    <p className="text-[11px] text-[#687080]">Gates cleared</p>
                  </div>
                  <div className="rounded-lg border border-slate-200/90 bg-white p-3">
                    <p className="font-mono text-lg font-semibold text-[#14161A] tabular-nums">
                      {passedChapters}/{unit1Quizzes.length}
                    </p>
                    <p className="text-[11px] text-[#687080]">Checks passed</p>
                  </div>
                  <div className="rounded-lg border border-slate-200/90 bg-white p-3">
                    <p className="font-mono text-lg font-semibold text-[#16A34A] tabular-nums">
                      {totalLeaderboardPoints > 0 ? `${totalLeaderboardPoints} pts` : `${accuracyPct}%`}
                    </p>
                    <p className="text-[11px] text-[#687080]">
                      {totalLeaderboardPoints > 0 ? 'Session points' : 'Check accuracy'}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between text-xs text-[#687080]">
                  <span>Pass threshold (Admin policy)</span>
                  <span className="font-mono font-semibold text-[#14161A] tabular-nums">
                    ≥ {passPercentage}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section key={tab} className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 animate-panel-enter">
        {tab === 'gates' ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Gate Sidebar */}
            <aside className="min-w-0 space-y-2.5 lg:col-span-4 lg:sticky lg:top-20">
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-4 py-3.5 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-[#14161A]">
                    Mandatory gate exams (15 Qs each)
                  </h2>
                  <p className="text-[11px] text-[#6B7280]">
                    Questions reshuffle on retry; A/B/C/D options stay fixed
                  </p>
                </div>

                <div className="divide-y divide-slate-100">
                  {UNIT1_GATE_EXAMS.map((gate) => {
                    const cleared = isGatePassed('gdt-fundamentals', gate.id);
                    const isActive = activeGate.id === gate.id;

                    return (
                      <button
                        key={gate.id}
                        type="button"
                        onClick={() => selectGate(gate.id)}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                          isActive ? 'bg-slate-50' : 'bg-white hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold ${
                              isActive
                                ? 'bg-[#C81E2B] text-white'
                                : cleared
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-[#4E5563]'
                            }`}
                          >
                            G{gate.number}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#14161A]">
                              {gate.title}
                            </p>
                            <p className="text-[11px] text-[#6B7280] tabular-nums">
                              15 questions · Ch {String(gate.chapters[0]).padStart(2, '0')}–
                              {String(gate.chapters[gate.chapters.length - 1]).padStart(2, '0')}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            cleared
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-[#4E5563]'
                          }`}
                        >
                          {cleared ? 'Cleared' : 'Start'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            <div className="min-w-0 lg:col-span-8">
              <GatePassQuiz
                key={activeGate.id}
                exam={activeGate}
                nextChapterHref={
                  activeGate.unlocksChapter
                    ? `/courses/gdt-fundamentals/lesson/${String(activeGate.unlocksChapter).padStart(2, '0')}`
                    : undefined
                }
                nextChapterLabel={
                  activeGate.unlocksChapter
                    ? `Continue to Chapter ${String(activeGate.unlocksChapter).padStart(2, '0')}`
                    : undefined
                }
                onNextGate={
                  activeGateIdx < UNIT1_GATE_EXAMS.length - 1
                    ? () => selectGate(UNIT1_GATE_EXAMS[activeGateIdx + 1].id)
                    : undefined
                }
              />
            </div>
          </div>
        ) : (
          <>
            <div className="lg:hidden mb-5">
              <div
                ref={mobileTabsRef}
                className="-mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar pb-1"
                role="tablist"
                aria-label="Unit 1 Chapters"
              >
                {unit1Quizzes.map((ch) => {
                  const summary = getChapterScoreSummary(
                    ch,
                    progress[ch.chapter],
                    passPercentage,
                  );
                  const isActive = activeChapter === ch.chapter;
                  return (
                    <button
                      key={ch.chapter}
                      data-chapter-tab={ch.chapter}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => selectChapter(ch.chapter)}
                      className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                        isActive
                          ? 'border-[#C81E2B] bg-[#C81E2B] text-white'
                          : summary.passed
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-[#4E5563]'
                      }`}
                    >
                      <span className="font-mono tabular-nums">
                        {String(ch.chapter).padStart(2, '0')}
                      </span>
                      <span>{ch.shortTitle}</span>
                      {summary.passed && (
                        <CheckCircle2
                          className={`h-3.5 w-3.5 ${isActive ? 'text-white' : 'text-emerald-600'}`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-20">
                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-slate-200">
                    <h2 className="text-sm font-semibold text-[#14161A]">
                      Optional chapter checks ({totalQuestions} Qs)
                    </h2>
                    <p className="text-[11px] text-[#6B7280]">
                      Earn up to +15 leaderboard points per chapter
                    </p>
                  </div>

                  <div className="divide-y divide-slate-100" role="tablist" aria-label="Unit 1 Chapters">
                    {unit1Quizzes.map((ch) => {
                      const summary = getChapterScoreSummary(
                        ch,
                        progress[ch.chapter],
                        passPercentage,
                      );
                      const isActive = activeChapter === ch.chapter;

                      return (
                        <button
                          key={ch.chapter}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => selectChapter(ch.chapter)}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                            isActive ? 'bg-slate-50' : 'bg-white hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-xs font-medium tabular-nums ${
                                isActive
                                  ? 'bg-[#C81E2B] text-white'
                                  : summary.passed
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-[#4E5563]'
                              }`}
                            >
                              {String(ch.chapter).padStart(2, '0')}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`truncate text-xs ${
                                  isActive
                                    ? 'font-semibold text-[#14161A]'
                                    : 'font-medium text-[#14161A]'
                                }`}
                              >
                                {ch.title}
                              </p>
                              <p className="text-[11px] text-[#6B7280] tabular-nums">
                                {ch.questions.length} questions
                              </p>
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                              summary.passed
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : summary.checkedCount > 0
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-slate-100 text-[#6B7280]'
                            }`}
                          >
                            {summary.allChecked
                              ? `${summary.correctCount}/${summary.total}`
                              : summary.checkedCount > 0
                              ? `${summary.checkedCount}/5`
                              : 'Start'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </aside>

              <div className="lg:col-span-8 space-y-4">
                {chapterData.linkedLessonHref && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-[#6B7280]">Lecture video</span>
                      <p className="truncate text-xs font-semibold text-[#14161A]">
                        Chapter {String(chapterData.chapter).padStart(2, '0')}: {chapterData.title}
                      </p>
                    </div>
                    <Link
                      href={chapterData.linkedLessonHref}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#14161A] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Watch lecture</span>
                    </Link>
                  </div>
                )}

                <ChapterQuiz
                  chapterNumber={activeChapter}
                  onPrevChapter={
                    activeChapter > 1 ? () => selectChapter(activeChapter - 1) : undefined
                  }
                  onNextChapter={
                    activeChapter < unit1Quizzes.length
                      ? () => selectChapter(activeChapter + 1)
                      : undefined
                  }
                />
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}

export default function Unit1QuizzesPage() {
  return (
    <LmsShell>
      <RequireLessonAuth lessonTitle="Unit 1: GD&T Assessments" resourceType="quiz">
        <Suspense fallback={<QuizWorkspaceSkeleton />}>
          <QuizzesWorkspace />
        </Suspense>
      </RequireLessonAuth>
    </LmsShell>
  );
}
