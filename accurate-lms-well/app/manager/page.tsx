'use client';

import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Copy,
  Download,
  Eye,
  Mail,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ProgressMeter } from '../components/AdminUi';
import { downloadCsv } from '../lib/csv-export';
import { courses, trainingBatches } from '../lib/data';
import { useManagerStore } from '../lib/manager-store';
import { useAuth } from '../lib/auth-context';
import { canManageCourseWhitelist, COURSES_ACCESS_CONFIG } from '../lib/courses-access-config';
import {
  generateTalentRecommendations,
  getLiveCourseQualitySummary,
  rankProjectCandidates,
  type CandidateFilter,
  type CandidateLimit,
} from '../lib/talent-scoring';

function formatHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function ExecutiveOverviewPage() {
  const { role, user } = useAuth();
  const showCourseWhitelist = canManageCourseWhitelist(role, user?.communityRole);
  const { students, policies, courseRatings, recordExport } = useManagerStore();
  const [selectedBatch, setSelectedBatch] = useState<string>('all');
  const [candidateFilter, setCandidateFilter] = useState<CandidateFilter>('all');
  const [candidateLimit, setCandidateLimit] = useState<CandidateLimit>('top5');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [outreachOpen, setOutreachOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState(
    'Accurate Academy: Client Project Staffing & Certification Update',
  );
  const [emailBody, setEmailBody] = useState(
    'Hi team,\n\nYou have been shortlisted based on your Unit 1 GD&T accuracy and training consistency. Please confirm your availability for upcoming client project deployment.\n\nRegards,\nAccurate Academy Admin',
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [, setRatingRefreshTick] = useState(0);
  const reduceMotion = useReducedMotion();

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

  const scopedStudents = useMemo(
    () =>
      selectedBatch === 'all'
        ? students
        : students.filter((s) => s.batchId === selectedBatch),
    [students, selectedBatch],
  );

  const rankedAll = useMemo(
    () => rankProjectCandidates(scopedStudents, policies.passPercentage, 'all', 'all'),
    [scopedStudents, policies.passPercentage],
  );

  const visibleCandidates = useMemo(
    () =>
      rankProjectCandidates(
        scopedStudents,
        policies.passPercentage,
        candidateFilter,
        candidateLimit,
      ),
    [scopedStudents, policies.passPercentage, candidateFilter, candidateLimit],
  );

  const recommendations = useMemo(
    () => generateTalentRecommendations(scopedStudents, policies.passPercentage),
    [scopedStudents, policies.passPercentage],
  );

  const qualitySummary = useMemo(
    () => getLiveCourseQualitySummary(activeCourse, scopedStudents, courseRatings[activeCourse.id]),
    [activeCourse, scopedStudents, courseRatings],
  );

  const execMetrics = useMemo(() => {
    const total = scopedStudents.length;
    const certifiedCount = scopedStudents.filter((s) => s.certificateStatus === 'issued').length;
    const pipeline1to2Count = scopedStudents.filter(
      (s) => s.projectedCertWindow === '1-2_weeks',
    ).length;
    const avgReadiness =
      rankedAll.length > 0
        ? Math.round(rankedAll.reduce((sum, c) => sum + c.readinessScore, 0) / rankedAll.length)
        : 0;
    const avgFirstTry =
      total > 0
        ? Math.round(
            scopedStudents.reduce((sum, s) => sum + s.firstAttemptPassRate, 0) / total,
          )
        : 0;
    const avgConsistency =
      total > 0
        ? Math.round(scopedStudents.reduce((sum, s) => sum + s.consistencyScore, 0) / total)
        : 0;
    const avgLoginDays =
      total > 0
        ? (scopedStudents.reduce((sum, s) => sum + s.loginDaysLast14, 0) / total).toFixed(1)
        : '0';
    const completedWithDays = scopedStudents
      .map((s) => s.completionDays)
      .filter((d): d is number => typeof d === 'number');
    const avgCompletionDays =
      completedWithDays.length > 0
        ? Math.round(completedWithDays.reduce((a, b) => a + b, 0) / completedWithDays.length)
        : null;

    return {
      total,
      certifiedCount,
      pipeline1to2Count,
      avgReadiness,
      avgFirstTry,
      avgConsistency,
      avgLoginDays,
      avgCompletionDays,
    };
  }, [scopedStudents, rankedAll]);

  const pendingApprovals = useMemo(
    () => scopedStudents.filter((s) => s.certificateStatus === 'pending_approval'),
    [scopedStudents],
  );

  const highlightCandidates = useMemo(() => {
    const topCertified = rankedAll.find((c) => c.student.certificateStatus === 'issued') ?? rankedAll[0];
    const topPending =
      rankedAll.find((c) => c.student.certificateStatus === 'pending_approval') ??
      rankedAll[1] ??
      rankedAll[0];
    return [topCertified, topPending].filter(Boolean);
  }, [rankedAll]);

  const paceBars = useMemo(() => {
    const sorted = [...rankedAll].slice(0, 4);
    const values = sorted.map((c) => c.student.firstAttemptPassRate);
    while (values.length < 4) values.push(72);
    return values.map((val, idx) => ({
      label: sorted[idx]?.student.avatar ?? `B${idx + 1}`,
      value: val,
      heightPct: Math.max(30, Math.min(100, val)),
      isLead: idx === 2 || val === Math.max(...values),
    }));
  }, [rankedAll]);

  const selectedCandidates = useMemo(
    () => rankedAll.filter((c) => selectedIds.includes(c.student.id)),
    [rankedAll, selectedIds],
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectTop5 = () => {
    const topIds = rankedAll.slice(0, 5).map((c) => c.student.id);
    setSelectedIds(topIds);
    setNotice(`Selected top ${topIds.length} candidates by composite readiness.`);
  };

  const handleCopyEmails = async () => {
    const targets = selectedCandidates.length > 0 ? selectedCandidates : visibleCandidates;
    const list = targets.map((c) => c.student.email).join(', ');
    if (!list) return;
    try {
      await navigator.clipboard.writeText(list);
      setNotice(`Copied ${targets.length} candidate email addresses to clipboard.`);
    } catch {
      setNotice(`Recipients prepared: ${list}`);
    }
  };

  const handleExportCandidatePack = () => {
    const targets = selectedCandidates.length > 0 ? selectedCandidates : visibleCandidates;
    const headers = [
      'Rank',
      'Name',
      'Email',
      'Role',
      'Batch',
      'Readiness Score',
      'Consistency (/100)',
      'Login Days (Last 14d)',
      'Pace',
      'First-Try Pass (%)',
      'Time Spent',
      'Cert Forecast',
      'Certificate Status',
    ];
    const rows = targets.map((c) => [
      c.rank,
      c.student.name,
      c.student.email,
      c.student.role,
      c.student.batchId,
      c.readinessScore,
      c.student.consistencyScore,
      `${c.student.loginDaysLast14}/14`,
      c.paceDisplay,
      c.student.firstAttemptPassRate,
      formatHours(c.student.timeSpentMinutes),
      c.certWindowLabel,
      c.student.certificateStatus,
    ]);
    downloadCsv(`acqe-talent-shortlist-${selectedBatch}.csv`, headers, rows);
    recordExport(`Talent Staffing Pack (${targets.length} learners)`, rows.length);
    setNotice(`Exported ${rows.length} ranked learner dossiers to CSV.`);
  };

  const mailtoHref = useMemo(() => {
    const targets = selectedCandidates.length > 0 ? selectedCandidates : visibleCandidates;
    const bcc = encodeURIComponent(targets.map((c) => c.student.email).join(','));
    const subj = encodeURIComponent(emailSubject);
    const body = encodeURIComponent(emailBody);
    return `mailto:?bcc=${bcc}&subject=${subj}&body=${body}`;
  }, [selectedCandidates, visibleCandidates, emailSubject, emailBody]);

  const passDelta = execMetrics.avgFirstTry - policies.passPercentage;

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
      {/* Full-Width Executive Header + Controls */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <span className="font-mono text-xs font-medium text-[#C81E2B]">
              Admin console · Talent overview
            </span>
            <h1 className="mt-1 text-2xl sm:text-[28px] font-semibold tracking-[-0.015em] text-[#14161A] leading-tight">
              Executive <span className="text-[#C81E2B]">staffing</span> &amp; cohort readiness
            </h1>
            <p className="mt-1.5 text-sm text-[#4E5563] tabular-nums leading-relaxed">
              {execMetrics.certifiedCount + execMetrics.pipeline1to2Count} engineers project-ready ·{' '}
              {execMetrics.certifiedCount} certified · {execMetrics.pipeline1to2Count} in final pipeline
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0 print:hidden">
            <select
              aria-label="Filter dashboard by training batch"
              value={selectedBatch}
              onChange={(e) => {
                setSelectedBatch(e.target.value);
                setSelectedIds([]);
              }}
              className="h-9 w-full sm:w-auto rounded-lg border border-slate-200/90 bg-[#F5F6F8] px-3 text-xs font-medium text-[#14161A] focus:border-[#C81E2B] outline-none"
            >
              <option value="all">All batches ({students.length})</option>
              {trainingBatches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.id} · {batch.mode}
                </option>
              ))}
            </select>

            <Link
              href="/manager/reports#policies"
              className="inline-flex h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#687080]" strokeWidth={1.5} />
              <span className="font-mono tabular-nums whitespace-nowrap">Rule: {policies.passPercentage}% pass</span>
            </Link>

            <button
              type="button"
              onClick={handleExportCandidatePack}
              className="inline-flex h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="whitespace-nowrap">Export talent pack</span>
            </button>
            {showCourseWhitelist && (
              <Link
                href={COURSES_ACCESS_CONFIG.adminWhitelistRoute}
                className="inline-flex h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-4 text-xs font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B] focus-visible:ring-offset-2"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#687080]" strokeWidth={1.5} />
                <span className="whitespace-nowrap">Course email access</span>
              </Link>
            )}
          </div>
        </div>

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" strokeWidth={1.5} />
            <span>{notice}</span>
          </div>
        )}
      </section>

      {/* 5 KPI Summary Cards */}
      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        <article className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#687080]">Project-ready</span>
            <Award className="h-4 w-4 text-[#687080] shrink-0" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl sm:text-[28px] font-semibold tracking-[-0.01em] text-[#14161A] leading-none tabular-nums">
              {execMetrics.certifiedCount} issued
            </p>
            <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
              {execMetrics.avgReadiness}/100 cohort readiness
            </p>
          </div>
        </article>

        <article className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#687080]">Certifying soon</span>
            <TrendingUp className="h-4 w-4 text-[#687080] shrink-0" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl sm:text-[28px] font-semibold tracking-[-0.01em] text-[#14161A] leading-none tabular-nums">
              {execMetrics.pipeline1to2Count} learners
            </p>
            <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
              {pendingApprovals.length} ready for sign-off
            </p>
          </div>
        </article>

        <article className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#687080]">First-time pass</span>
            <Target className="h-4 w-4 text-[#687080] shrink-0" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl sm:text-[28px] font-semibold tracking-[-0.01em] text-[#16A34A] leading-none tabular-nums">
              {execMetrics.avgFirstTry}%
            </p>
            <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
              vs {policies.passPercentage}% threshold
            </p>
          </div>
        </article>

        <article className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#687080]">Speed &amp; cadence</span>
            <Clock3 className="h-4 w-4 text-[#687080] shrink-0" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl sm:text-[28px] font-semibold tracking-[-0.01em] text-[#14161A] leading-none tabular-nums">
              {execMetrics.avgCompletionDays ? `${execMetrics.avgCompletionDays}d pace` : `${execMetrics.avgLoginDays}/14d`}
            </p>
            <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
              {execMetrics.avgLoginDays} / 14 active days
            </p>
          </div>
        </article>

        <article className="col-span-2 md:col-span-1 rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#687080]">Course rating</span>
            <Star className="h-4 w-4 fill-amber-400 text-amber-400 shrink-0" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl sm:text-[28px] font-semibold tracking-[-0.01em] text-[#14161A] leading-none tabular-nums">
              {qualitySummary.ratingSummary.averageRating.toFixed(2)} / 5
            </p>
            <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
              {qualitySummary.ratingSummary.totalRatings} ratings · {qualitySummary.viewsCount} views
            </p>
          </div>
        </article>
      </section>

      {/* Balanced 3-Column Bento Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Action Queue */}
        <article className="lg:col-span-4 rounded-xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#14161A]">Action Queue</h2>
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md border border-slate-200/90 bg-[#F5F6F8] px-1.5 font-mono text-[11px] font-medium text-[#4E5563] tabular-nums">
                {recommendations.length}
              </span>
            </div>
            <span className="text-xs text-[#687080]">Priority items</span>
          </header>

          <div className="space-y-2.5 flex-1">
            {recommendations.map((rec) => (
              <Link
                key={rec.id}
                href={rec.href}
                className="group flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-3 transition-colors hover:border-slate-300 hover:bg-white"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-white">
                    {rec.tone === 'emerald' ? (
                      <ShieldCheck className="h-4 w-4 text-[#16A34A]" strokeWidth={1.5} />
                    ) : rec.tone === 'crimson' ? (
                      <AlertCircle className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.5} />
                    ) : (
                      <Clock3 className="h-4 w-4 text-[#4E5563]" strokeWidth={1.5} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#14161A] group-hover:text-[#C81E2B] transition-colors">
                      {rec.headline}
                    </p>
                    <p className="truncate text-[11px] text-[#687080]">{rec.category}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#687080] group-hover:text-[#14161A]" strokeWidth={1.5} />
              </Link>
            ))}
          </div>
        </article>

        {/* Progress & Pace Card */}
        <article className="lg:col-span-4 rounded-xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#14161A]">Progress &amp; Pace</h2>
            <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-medium text-[#C81E2B] tabular-nums">
              {execMetrics.avgCompletionDays ? `${execMetrics.avgCompletionDays}d pace` : `${execMetrics.avgLoginDays}/14d`}
            </span>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 flex-1">
            <div>
              <span className="text-xs text-[#687080]">First-time pass</span>
              <p className="mt-1 text-[32px] font-semibold tracking-[-0.02em] text-[#14161A] leading-none tabular-nums">
                {execMetrics.avgFirstTry}%
              </p>
              <p className="mt-1.5 font-mono text-[11px] text-[#16A34A] tabular-nums">
                {passDelta >= 0 ? `+${passDelta}%` : `${passDelta}%`} vs {policies.passPercentage}% rule
              </p>
            </div>

            {/* 4-Bar Chart on Muted Baseline */}
            <div className="flex items-end gap-2.5 h-28 pt-6 border-b border-slate-200/80 pb-1">
              {paceBars.map((bar, i) => (
                <div key={`${bar.label}-${i}`} className="relative flex flex-col items-center gap-1">
                  {bar.isLead && (
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 rounded bg-[#14161A] px-1.5 py-0.5 font-mono text-[10px] font-medium text-white whitespace-nowrap tabular-nums">
                      {bar.value}%
                    </span>
                  )}
                  <div
                    className={`w-4 rounded-t-sm transition-colors ${
                      bar.isLead ? 'bg-[#C81E2B]' : 'bg-slate-200'
                    }`}
                    style={{ height: `${Math.round((bar.heightPct / 100) * 72)}px` }}
                    title={`${bar.label}: ${bar.value}%`}
                  />
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* Readiness Highlights */}
        <article className="lg:col-span-4 rounded-xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#14161A]">Readiness Highlights</h2>
            <Link href="/manager/students" className="text-xs font-medium text-[#C81E2B] hover:underline">
              View roster
            </Link>
          </div>

          <div className="space-y-2.5 flex-1 flex flex-col justify-center">
            {highlightCandidates.map((c) => {
              const isIssued = c.student.certificateStatus === 'issued';
              const ringColor = isIssued ? '#16A34A' : '#C81E2B';
              const circumference = 125.6;
              const offset = circumference - (c.readinessScore / 100) * circumference;

              return (
                <div
                  key={c.student.id}
                  className="rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <svg className="w-10 h-10 shrink-0 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
                      <circle cx="24" cy="24" r="20" fill="none" stroke="#E2E8F0" strokeWidth="4" />
                      <circle
                        cx="24"
                        cy="24"
                        r="20"
                        fill="none"
                        stroke={ringColor}
                        strokeWidth="4"
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="min-w-0">
                      <span
                        className={`block text-[11px] font-medium ${
                          isIssued ? 'text-[#16A34A]' : 'text-[#C81E2B]'
                        }`}
                      >
                        {isIssued ? 'Certified' : 'Pending sign-off'}
                      </span>
                      <span className="block truncate text-sm font-semibold text-[#14161A]">
                        {c.student.name}
                      </span>
                      <span className="block font-mono text-[11px] text-[#687080] tabular-nums">
                        {c.student.loginDaysLast14}/14d · {formatHours(c.student.timeSpentMinutes)}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#14161A] tabular-nums shrink-0">
                    {c.readinessScore}%
                  </span>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {/* Project Staffing Shortlist Table */}
      <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-200/90 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="font-mono text-xs font-medium text-[#C81E2B]">Project staffing shortlist</span>
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-[#14161A]">
              Top Candidates by Readiness &amp; Accuracy
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div className="flex max-w-full overflow-x-auto no-scrollbar gap-1 rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-1">
              {(
                [
                  ['all', 'All ranked'],
                  ['certified', 'Certified'],
                  ['1-2_weeks', '1–2 wks'],
                  ['attention', 'Needs support'],
                ] as [CandidateFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCandidateFilter(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    candidateFilter === key
                      ? 'bg-white text-[#14161A] shadow-sm'
                      : 'text-[#687080] hover:text-[#14161A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              aria-label="Candidate count limit"
              value={candidateLimit}
              onChange={(e) => setCandidateLimit(e.target.value as CandidateLimit)}
              className="h-9 rounded-lg border border-slate-200/90 bg-white px-2.5 text-xs font-medium text-[#14161A] outline-none focus:border-[#C81E2B]"
            >
              <option value="top5">Top 5</option>
              <option value="top10">Top 10</option>
              <option value="all">All ({scopedStudents.length})</option>
            </select>
          </div>
        </div>

        {/* Mass Outreach & Selection Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 bg-[#F5F6F8] px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleSelectTop5}
              className="h-8 rounded-lg border border-slate-200/90 bg-white px-3 font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
            >
              Select Top 5
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs font-medium text-[#687080] hover:text-[#14161A]"
              >
                Clear ({selectedIds.length})
              </button>
            )}
            <span className="text-[#687080] tabular-nums">
              {selectedIds.length > 0
                ? `${selectedIds.length} selected for outreach`
                : `Showing ${visibleCandidates.length} ranked learners`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyEmails}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-[#14161A] transition-colors hover:bg-[#F5F6F8]"
            >
              <Copy className="h-3.5 w-3.5 text-[#687080]" strokeWidth={1.5} />
              <span>Copy emails</span>
            </button>

            <button
              type="button"
              onClick={() => setOutreachOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#C81E2B] px-3 text-xs font-medium text-white transition-colors hover:bg-[#A81824]"
            >
              <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>
                Email {selectedIds.length > 0 ? `selected (${selectedIds.length})` : 'shortlist'}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/90 bg-[#F5F6F8]/70 text-[11px] font-medium text-[#687080]">
                <th className="py-3 pl-5 pr-2 w-8">
                  <span className="sr-only">Select</span>
                </th>
                <th className="py-3 px-2 w-12">Rank</th>
                <th className="py-3 px-3">Candidate</th>
                <th className="py-3 px-3 text-right">Readiness</th>
                <th className="py-3 px-3 w-36">Consistency</th>
                <th className="py-3 px-3 text-right">Pace &amp; Time</th>
                <th className="py-3 px-3 text-right">1st-Try Pass</th>
                <th className="py-3 pl-3 pr-5 text-right">Cert Forecast</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {visibleCandidates.map((c) => {
                const isSelected = selectedIds.includes(c.student.id);
                const forecastTone =
                  c.student.projectedCertWindow === 'certified'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : c.student.projectedCertWindow === '1-2_weeks'
                    ? 'border-slate-300 bg-[#F0F2F5] text-[#14161A]'
                    : c.student.projectedCertWindow === 'at_risk'
                    ? 'border-rose-200 bg-rose-50 text-[#C81E2B]'
                    : 'border-slate-200 bg-white text-[#4E5563]';

                return (
                  <tr
                    key={c.student.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-rose-50/35' : 'hover:bg-[#F5F6F8]/80'
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-2">
                      <input
                        type="checkbox"
                        aria-label={`Select ${c.student.name}`}
                        checked={isSelected}
                        onChange={() => toggleSelect(c.student.id)}
                        className="h-4 w-4 rounded border-slate-300 accent-[#C81E2B]"
                      />
                    </td>
                    <td className="py-3.5 px-2 font-mono font-medium text-[#687080] tabular-nums">
                      #{c.rank}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-[#F5F6F8] text-[11px] font-semibold text-[#14161A]">
                          {c.student.avatar}
                        </span>
                        <div>
                          <p className="font-semibold text-[#14161A]">{c.student.name}</p>
                          <p className="text-[11px] text-[#687080]">
                            {c.student.role} · {c.student.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold text-[#14161A] tabular-nums">
                      {c.readinessScore}/100
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center justify-between font-mono text-[11px] mb-1 tabular-nums">
                        <span className="text-[#4E5563]">{c.student.loginDaysLast14}/14d</span>
                        <span className="font-semibold text-[#14161A]">
                          {c.student.consistencyScore}%
                        </span>
                      </div>
                      <ProgressMeter
                        value={c.student.consistencyScore}
                        label={`${c.student.name} consistency`}
                      />
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      <p className="font-mono font-medium text-[#14161A]">{c.paceDisplay}</p>
                      <p className="text-[11px] text-[#687080]">
                        {formatHours(c.student.timeSpentMinutes)}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums">
                      <span
                        className={
                          c.student.firstAttemptPassRate >= policies.passPercentage
                            ? 'text-[#16A34A]'
                            : 'text-[#C81E2B]'
                        }
                      >
                        {c.student.firstAttemptPassRate}%
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${forecastTone}`}
                      >
                        {c.certWindowLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Shortlist Cards */}
        <div className="divide-y divide-slate-200/70 md:hidden">
          {visibleCandidates.map((c) => {
            const isSelected = selectedIds.includes(c.student.id);
            return (
              <div key={c.student.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      aria-label={`Select ${c.student.name}`}
                      checked={isSelected}
                      onChange={() => toggleSelect(c.student.id)}
                      className="mt-1 h-4 w-4 rounded accent-[#C81E2B]"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#14161A]">
                        #{c.rank} {c.student.name}
                      </p>
                      <p className="text-xs text-[#687080]">{c.student.role}</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#14161A] tabular-nums">
                    {c.readinessScore}/100
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-[#4E5563] tabular-nums">
                  <span>{c.student.loginDaysLast14}/14d</span>
                  <span>{c.paceDisplay}</span>
                  <span>{c.student.firstAttemptPassRate}% pass</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom 3-Column Analytics Row */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        {/* Course Engagement */}
        <article className="lg:col-span-4 rounded-xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-xs font-medium text-[#C81E2B]">Course engagement</span>
                <h3 className="mt-0.5 text-base font-semibold text-[#14161A]">
                  Views &amp; Completions
                </h3>
              </div>
              <Eye className="h-4 w-4 text-[#687080] shrink-0" strokeWidth={1.5} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-3">
                <span className="text-[#687080]">Most viewed</span>
                <p className="mt-1 text-lg font-semibold text-[#14161A] tabular-nums">
                  {qualitySummary.viewsCount} views
                </p>
                <p className="text-[11px] text-[#687080]">Unit 1 GD&amp;T</p>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-3">
                <span className="text-[#687080]">Paused / Dropped</span>
                <p className="mt-1 text-lg font-semibold text-[#C81E2B] tabular-nums">
                  {qualitySummary.pausedOrDroppedCount} learners
                </p>
                <p className="text-[11px] text-[#687080] tabular-nums">
                  {qualitySummary.completedCount} finished · {qualitySummary.inProgressCount} active
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-[#4E5563]">Unit completion rate</span>
                <span className="font-mono font-semibold text-[#14161A]">
                  {qualitySummary.completionRatePct}%
                </span>
              </div>
              <ProgressMeter value={qualitySummary.completionRatePct} label="Unit completion" />
            </div>
          </div>

          <Link
            href="/manager/analytics"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#C81E2B] hover:underline"
          >
            <span>Open Course Quality Matrix</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
        </article>

        {/* Live Learner Ratings */}
        <article className="lg:col-span-4 rounded-xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-xs font-medium text-[#C81E2B]">Feedback</span>
                <h3 className="mt-0.5 text-base font-semibold text-[#14161A]">
                  Live Learner Ratings
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 tabular-nums">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" strokeWidth={1.5} />
                {qualitySummary.ratingSummary.averageRating.toFixed(2)}
              </span>
            </div>

            <div className="space-y-2 text-xs tabular-nums">
              {([5, 4, 3, 2, 1] as const).map((star) => {
                const count = qualitySummary.ratingSummary.starDistribution[star];
                const pct =
                  qualitySummary.ratingSummary.totalRatings > 0
                    ? Math.round((count / qualitySummary.ratingSummary.totalRatings) * 100)
                    : 0;
                return (
                  <div key={star} className="flex items-center gap-2.5">
                    <span className="w-7 font-mono font-medium text-[#14161A]">{star}★</span>
                    <div className="h-2 flex-1 rounded-full bg-[#F0F2F5] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          star >= 4 ? 'bg-amber-400' : star === 3 ? 'bg-slate-400' : 'bg-[#C81E2B]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-16 text-right font-mono text-[#687080]">
                      {count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-[11px] text-[#687080] tabular-nums">
            {qualitySummary.ratingSummary.totalRatings} total post-lesson submissions
          </p>
        </article>

        {/* Certificate Queue */}
        <article className="lg:col-span-4 rounded-xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-xs font-medium text-[#C81E2B]">Signatory &amp; policy</span>
                <h3 className="mt-0.5 text-base font-semibold text-[#14161A]">
                  Certificate Queue ({pendingApprovals.length})
                </h3>
              </div>
              <ShieldCheck className="h-4 w-4 text-[#16A34A] shrink-0" strokeWidth={1.5} />
            </div>

            {pendingApprovals.length > 0 ? (
              <div className="space-y-2">
                {pendingApprovals.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-[#F5F6F8] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#14161A]">{s.name}</p>
                      <p className="truncate text-[11px] text-[#687080] tabular-nums">
                        {s.role} · {s.scores['gdt-fundamentals']}% avg
                      </p>
                    </div>
                    <Link
                      href="/manager/reports#certificates"
                      className="shrink-0 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B] transition-colors"
                    >
                      Review
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-slate-200/80 bg-[#F5F6F8] px-3 py-2.5 text-xs text-[#4E5563]">
                No pending certificates awaiting sign-off.
              </p>
            )}
          </div>

          <div className="border-t border-slate-200/70 pt-3 flex items-center justify-between text-xs">
            <span className="text-[#687080] tabular-nums">
              Pass rubric: <strong className="font-semibold text-[#14161A]">{policies.passPercentage}%</strong>
            </span>
            <Link
              href="/manager/reports#policies"
              className="font-medium text-[#C81E2B] hover:underline"
            >
              Adjust threshold →
            </Link>
          </div>
        </article>
      </section>

      {/* Mass Email Composer Modal */}
      <AnimatePresence>
        {outreachOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="outreach-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm"
          >
            <motion.div
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 6 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 4 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xl"
            >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3">
              <div>
                <span className="font-mono text-xs font-medium text-[#C81E2B]">Candidate outreach</span>
                <h3 id="outreach-modal-title" className="text-base font-semibold text-[#14161A]">
                  Mass Email Shortlisted Learners
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close email composer"
                onClick={() => setOutreachOpen(false)}
                className="rounded-lg p-1.5 text-[#687080] hover:bg-[#F5F6F8] hover:text-[#14161A] transition-colors"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="text-xs space-y-3">
              <div>
                <p className="font-medium text-[#4E5563] mb-1">
                  Recipients ({(selectedCandidates.length > 0 ? selectedCandidates : visibleCandidates).length}):
                </p>
                <div className="max-h-24 overflow-y-auto rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-2.5 text-[11px] font-mono text-[#14161A]">
                  {(selectedCandidates.length > 0 ? selectedCandidates : visibleCandidates)
                    .map((c) => `${c.student.name} <${c.student.email}>`)
                    .join(', ')}
                </div>
              </div>

              <div>
                <label htmlFor="mass-email-subject" className="block font-medium text-[#4E5563] mb-1">
                  Subject
                </label>
                <input
                  id="mass-email-subject"
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-[#14161A] focus:border-[#C81E2B] outline-none"
                />
              </div>

              <div>
                <label htmlFor="mass-email-body" className="block font-medium text-[#4E5563] mb-1">
                  Message
                </label>
                <textarea
                  id="mass-email-body"
                  rows={4}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full rounded-lg border border-slate-200/90 bg-white p-3 text-xs text-[#14161A] focus:border-[#C81E2B] outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/80 pt-3">
              <button
                type="button"
                onClick={handleCopyEmails}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-[#14161A] hover:bg-[#F5F6F8] transition-colors"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Copy Emails</span>
              </button>
              <a
                href={mailtoHref}
                onClick={() => {
                  const count = (selectedCandidates.length > 0 ? selectedCandidates : visibleCandidates).length;
                  setNotice(`Opened email client draft for ${count} candidates.`);
                  setOutreachOpen(false);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white hover:bg-[#A81824] transition-colors"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Open in Mail Client</span>
              </a>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
