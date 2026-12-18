'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  Mail,
  RefreshCw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AdminPageHeader,
  CertificateBadge,
  LearnerStatusBadge,
  PracticalBadge,
  ProgressMeter,
} from '../../components/AdminUi';
import { TableWorkspaceSkeleton } from '../../components/Skeletons';
import { downloadCsv } from '../../lib/csv-export';
import { courses, trainingBatches, type Student } from '../../lib/data';
import { useManagerStore } from '../../lib/manager-store';

type FilterTab = 'all' | 'active' | 'attention' | 'ready';
type SortOption = 'progress-desc' | 'score-desc' | 'score-asc' | 'name-asc';

function formatHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function StudentProgressWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    students,
    tutorNotes,
    policies,
    enrollStudent,
    verifyPractical,
    updateCertificateStatus,
    resetStudentQuizAttempt,
    recordExport,
  } = useManagerStore();

  const activeCourse = courses[0];
  const releasedCount = activeCourse.lessons.filter((l) => l.state !== 'locked').length;

  const [searchTerm, setSearchTerm] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('progress-desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  // Enroll form state
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState('');
  const [formBatch, setFormBatch] = useState('BATCH-2026-Q4');
  const [formError, setFormError] = useState<string | null>(null);

  // Sync URL query params if navigated via Quick Access or Overview links
  useEffect(() => {
    const f = searchParams.get('filter');
    if (f === 'attention' || f === 'active' || f === 'ready' || f === 'all') {
      setFilterTab(f);
    }
    if (searchParams.get('action') === 'enroll') {
      setEnrollOpen(true);
    }
  }, [searchParams]);

  const closeEnrollModal = () => {
    setEnrollOpen(false);
    if (searchParams.get('action') === 'enroll') {
      router.replace('/manager/students', { scroll: false });
    }
  };

  // Close drawers on Escape
  useEffect(() => {
    if (!selectedStudentId && !enrollOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedStudentId(null);
        closeEnrollModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedStudentId, enrollOpen, searchParams]);

  const isAttention = (s: Student) =>
    s.status === 'idle' ||
    ((s.scores['gdt-fundamentals'] ?? 0) > 0 && (s.scores['gdt-fundamentals'] ?? 0) < policies.passPercentage);

  const isReadyOrCertified = (s: Student) =>
    s.certificateStatus === 'issued' || s.certificateStatus === 'pending_approval';

  const tabCounts = useMemo(
    () => ({
      all: students.length,
      active: students.filter((s) => s.status === 'active').length,
      attention: students.filter(isAttention).length,
      ready: students.filter(isReadyOrCertified).length,
    }),
    [students, policies.passPercentage],
  );

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = students.filter((s) => {
      if (filterTab === 'active' && s.status !== 'active') return false;
      if (filterTab === 'attention' && !isAttention(s)) return false;
      if (filterTab === 'ready' && !isReadyOrCertified(s)) return false;
      if (batchFilter !== 'all' && s.batchId !== batchFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const pA = a.progress['gdt-fundamentals'] ?? 0;
      const pB = b.progress['gdt-fundamentals'] ?? 0;
      const sA = a.scores['gdt-fundamentals'] ?? 0;
      const sB = b.scores['gdt-fundamentals'] ?? 0;
      if (sortBy === 'progress-desc') return pB - pA || sB - sA;
      if (sortBy === 'score-desc') return sB - sA || pB - pA;
      if (sortBy === 'score-asc') return sA - sB || pA - pB;
      return a.name.localeCompare(b.name);
    });
  }, [students, filterTab, batchFilter, searchTerm, sortBy, policies.passPercentage]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  const handleExportRoster = () => {
    const headers = [
      'Name',
      'Email',
      'Role',
      'Batch',
      'Status',
      'Progress (%)',
      'Chapters Completed',
      'Quiz Avg (%)',
      'Quiz Attempts',
      'Practical Status',
      'Certificate Status',
      'Certificate ID',
      'Time Spent (min)',
      'Last Active',
    ];
    const rows = filteredStudents.map((s) => [
      s.name,
      s.email,
      s.role,
      s.batchId,
      s.status,
      s.progress['gdt-fundamentals'] ?? 0,
      `${s.completedLessons['gdt-fundamentals']?.length ?? 0}/${releasedCount}`,
      s.scores['gdt-fundamentals'] ?? 0,
      s.quizAttempts,
      s.practicalStatus,
      s.certificateStatus,
      s.certificateId ?? '',
      s.timeSpentMinutes,
      s.lastActive,
    ]);
    downloadCsv('acqe-student-progress-roster.csv', headers, rows);
    recordExport('Student Progress Roster', rows.length);
    setNotice(`Downloaded CSV roster for ${rows.length} learners.`);
  };

  const handleExportSingleStudent = (s: Student) => {
    const headers = ['Chapter', 'Chapter Title', 'Completion Status', 'Quiz Score (%)'];
    const completed = s.completedLessons['gdt-fundamentals'] ?? [];
    const rows = activeCourse.lessons.map((lesson, idx) => {
      const chNum = idx + 1;
      const done = completed.includes(chNum);
      return [
        lesson.no,
        lesson.title,
        lesson.state === 'locked' ? 'Pending Release' : done ? 'Completed' : 'Pending',
        s.chapterScores[chNum] ?? '',
      ];
    });
    downloadCsv(`acqe-learner-${s.id}.csv`, headers, rows);
    recordExport(`Learner Transcript (${s.name})`, rows.length);
    setNotice(`Exported individual chapter transcript for ${s.name}.`);
  };

  const handleEnrollSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim() || !formRole.trim()) {
      setFormError('Please fill in full name, email, and role.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formEmail.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    const created = await enrollStudent({
      name: formName,
      email: formEmail,
      role: formRole,
      batchId: formBatch,
    });
    if (!created) {
      setFormError('Failed to enroll student. Please try again.');
      return;
    }
    setFormName('');
    setFormEmail('');
    setFormRole('');
    setFormError(null);
    closeEnrollModal();
    setFilterTab('all');
    setBatchFilter('all');
    setSelectedStudentId(created.id);
    setNotice(`Enrolled ${created.name} into ${created.batchId} and recorded the enrollment in the audit trail.`);
  };

  const toggleSelectLearner = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleCopyRosterEmails = async () => {
    const targets =
      selectedIds.length > 0
        ? filteredStudents.filter((s) => selectedIds.includes(s.id))
        : filteredStudents;
    const list = targets.map((s) => s.email).join(', ');
    if (!list) return;
    try {
      await navigator.clipboard.writeText(list);
      setNotice(`Copied ${targets.length} learner email addresses to clipboard.`);
    } catch {
      setNotice(`Recipients prepared: ${list}`);
    }
  };

  const rosterMailtoHref = useMemo(() => {
    const targets =
      selectedIds.length > 0
        ? filteredStudents.filter((s) => selectedIds.includes(s.id))
        : filteredStudents;
    const bcc = encodeURIComponent(targets.map((s) => s.email).join(','));
    const subj = encodeURIComponent('Accurate Academy Training Update');
    return `mailto:?bcc=${bcc}&subject=${subj}`;
  }, [filteredStudents, selectedIds]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
      <AdminPageHeader
        eyebrow="Admin console · Cohort roster"
        title="Learner Cohort & Chapter Mastery"
        description="Track chapter-by-chapter completion, consistency cadence, completion pace, and first-attempt accuracy across self-registered and batch-assigned learners."
        notice={notice}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportRoster}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              Export Roster ({filteredStudents.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setEnrollOpen(true);
              }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#4E5563] transition-colors hover:border-slate-300 hover:text-[#14161A]"
              title="Self-registration is primary; use only for manual overrides"
            >
              <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
              Add manually
            </button>
          </>
        }
      />

      {/* ── Filter & Search Toolbar ── */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Segmented Filter Tabs */}
          <div className="flex w-full sm:w-fit max-w-full overflow-x-auto no-scrollbar gap-1 rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-1">
            {(
              [
                ['all', `All (${tabCounts.all})`],
                ['active', `Active (${tabCounts.active})`],
                ['attention', `Needs Attention (${tabCounts.attention})`],
                ['ready', `Certified / Ready (${tabCounts.ready})`],
              ] as [FilterTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilterTab(id)}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                  filterTab === id
                    ? 'bg-white text-[#14161A] shadow-sm'
                    : 'text-[#4E5563] hover:text-[#14161A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#687080]" strokeWidth={1.5} />
            <input
              type="text"
              aria-label="Search students by name, email, or role"
              placeholder="Search learners"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200/90 bg-[#F5F6F8] pl-9 pr-3 text-sm text-[#14161A] placeholder:text-[#687080] focus:border-[#C81E2B] focus:bg-white outline-none transition-colors"
            />
          </div>
        </div>

        {/* Secondary Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-200/70 pt-3">
          <select
            aria-label="Filter by batch"
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className="h-9 w-full sm:w-auto rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-[#14161A] outline-none focus:border-[#C81E2B]"
          >
            <option value="all">All Batches</option>
            {trainingBatches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.id}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort learners"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-9 w-full sm:w-auto rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-[#14161A] outline-none focus:border-[#C81E2B]"
          >
            <option value="progress-desc">Sort: Progress (High to Low)</option>
            <option value="score-desc">Sort: Score (High to Low)</option>
            <option value="score-asc">Sort: Score (Low to High)</option>
            <option value="name-asc">Sort: Name (A to Z)</option>
          </select>

          {(filterTab !== 'all' || batchFilter !== 'all' || searchTerm) && (
            <button
              type="button"
              onClick={() => {
                setFilterTab('all');
                setBatchFilter('all');
                setSearchTerm('');
              }}
              className="ml-auto text-xs font-medium text-[#C81E2B] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* ── Bulk Selection & Outreach Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-[#F5F6F8] px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedIds(filteredStudents.map((s) => s.id))}
            className="h-8 rounded-lg border border-slate-200/90 bg-white px-3 font-medium text-[#14161A] transition-colors hover:border-[#C81E2B] hover:text-[#C81E2B]"
          >
            Select visible ({filteredStudents.length})
          </button>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="font-medium text-[#687080] hover:text-[#14161A]"
            >
              Clear ({selectedIds.length})
            </button>
          )}
          <span className="text-[#687080] tabular-nums">
            {selectedIds.length > 0
              ? `${selectedIds.length} learners selected`
              : 'Select learners for mass email'}
          </span>
        </div>

        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyRosterEmails}
            className="inline-flex h-8 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 font-medium text-[#14161A] transition-colors hover:bg-[#F5F6F8]"
          >
            <Copy className="h-3.5 w-3.5 text-[#687080]" strokeWidth={1.5} />
            <span>Copy emails</span>
          </button>
          <a
            href={rosterMailtoHref}
            onClick={() =>
              setNotice(
                `Prepared email draft for ${
                  selectedIds.length > 0 ? selectedIds.length : filteredStudents.length
                } learners.`,
              )
            }
            className="inline-flex h-8 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg bg-[#C81E2B] px-3 font-medium text-white transition-colors hover:bg-[#A81824]"
          >
            <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>
              Email {selectedIds.length > 0 ? `selected (${selectedIds.length})` : 'filtered'}
            </span>
          </a>
        </div>
      </div>

      {/* ── Learner Roster Table (Desktop) & Cards (Mobile) ── */}
      {filteredStudents.length === 0 ? (
        <div className="rounded-xl border border-slate-200/90 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#14161A]">No students match these filters</p>
          <p className="mt-1 text-xs text-[#687080]">
            Adjust the batch or search filter to view enrolled students.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Fixed-Column Table */}
          <div className="hidden lg:block overflow-hidden rounded-xl border border-slate-200/90 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full table-fixed border-collapse text-left" aria-label="Learner roster">
                <thead>
                  <tr className="border-b border-slate-200/90 bg-[#F5F6F8] text-[11px] font-semibold uppercase tracking-wide text-[#687080]">
                    <th className="w-11 px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all visible learners"
                        checked={
                          filteredStudents.length > 0 &&
                          filteredStudents.every((s) => selectedIds.includes(s.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(filteredStudents.map((s) => s.id));
                          } else {
                            setSelectedIds([]);
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 accent-[#C81E2B]"
                      />
                    </th>
                    <th className="w-[24%] px-3 py-3">Learner</th>
                    <th className="w-[11%] px-3 py-3">Status</th>
                    <th className="w-[11%] px-3 py-3">Activity</th>
                    <th className="w-[12%] px-3 py-3">Time &amp; Pace</th>
                    <th className="w-[15%] px-3 py-3">Progress</th>
                    <th className="w-[9%] px-3 py-3">Quiz Pass</th>
                    <th className="w-[14%] px-3 py-3">Credentials</th>
                    <th className="w-[88px] px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {filteredStudents.map((s) => {
                    const pct = s.progress['gdt-fundamentals'] ?? 0;
                    const done = s.completedLessons['gdt-fundamentals']?.length ?? 0;
                    const firstTry = s.firstAttemptPassRate ?? 0;
                    const belowThreshold = firstTry > 0 && firstTry < policies.passPercentage;
                    const isChecked = selectedIds.includes(s.id);
                    const hasConsistency =
                      typeof s.loginDaysLast14 === 'number' && typeof s.consistencyScore === 'number';
                    const paceLabel = s.completionDays
                      ? `${s.completionDays}d`
                      : typeof s.weeklySessions === 'number'
                      ? `${s.weeklySessions}/wk`
                      : null;

                    return (
                      <tr
                        key={s.id}
                        onClick={() => setSelectedStudentId(s.id)}
                        className={`cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-rose-50/30 hover:bg-rose-50/50'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td
                          className="px-4 py-3.5 align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Select ${s.name}`}
                            checked={isChecked}
                            onChange={() => toggleSelectLearner(s.id)}
                            className="h-4 w-4 rounded border-slate-300 accent-[#C81E2B]"
                          />
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-[#F5F6F8] text-xs font-semibold text-[#14161A]">
                              {s.avatar}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#14161A]">{s.name}</p>
                              <p className="truncate text-xs text-[#687080]">
                                {s.role} · {s.batchId}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <LearnerStatusBadge status={s.status} />
                        </td>
                        <td className="px-3 py-3.5 align-middle font-mono text-xs text-[#4E5563] tabular-nums">
                          {hasConsistency
                            ? `${s.loginDaysLast14}/14d (${s.consistencyScore}%)`
                            : s.lastActive || '—'}
                        </td>
                        <td className="px-3 py-3.5 align-middle font-mono text-xs text-[#14161A] tabular-nums">
                          <span>{formatHours(s.timeSpentMinutes)}</span>
                          {paceLabel && (
                            <span className="ml-1.5 text-[#687080]">· {paceLabel}</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <div className="w-full max-w-[150px]">
                            <div className="flex justify-between font-mono text-[11px] mb-1 tabular-nums">
                              <span className="text-[#687080]">
                                {done}/{releasedCount} ch
                              </span>
                              <span className="font-semibold text-[#14161A]">{pct}%</span>
                            </div>
                            <ProgressMeter value={pct} label={`${s.name} completion`} />
                          </div>
                        </td>
                        <td className="px-3 py-3.5 align-middle font-mono text-xs font-semibold tabular-nums">
                          {firstTry > 0 ? (
                            <span className={belowThreshold ? 'text-[#C81E2B]' : 'text-[#16A34A]'}>
                              {firstTry}%
                            </span>
                          ) : (
                            <span className="text-[#687080]">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <CertificateBadge status={s.certificateStatus} />
                            <PracticalBadge status={s.practicalStatus} />
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-middle text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedStudentId(s.id);
                            }}
                            className="h-8 rounded-lg border border-slate-200/90 bg-[#F5F6F8] px-3 text-xs font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B] transition-colors"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile / Tablet Card List */}
          <div className="lg:hidden space-y-3" aria-label="Learner roster">
            {filteredStudents.map((s) => {
              const pct = s.progress['gdt-fundamentals'] ?? 0;
              const done = s.completedLessons['gdt-fundamentals']?.length ?? 0;
              const firstTry = s.firstAttemptPassRate ?? 0;
              const belowThreshold = firstTry > 0 && firstTry < policies.passPercentage;
              const isChecked = selectedIds.includes(s.id);
              const paceLabel = s.completionDays
                ? `${s.completionDays}d`
                : typeof s.weeklySessions === 'number'
                ? `${s.weeklySessions}/wk`
                : null;

              return (
                <div
                  key={s.id}
                  onClick={() => setSelectedStudentId(s.id)}
                  className={`cursor-pointer rounded-xl border bg-white p-4 flex flex-col gap-3.5 transition-colors ${
                    isChecked
                      ? 'border-[#C81E2B]/50 bg-rose-50/20'
                      : 'border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${s.name}`}
                          checked={isChecked}
                          onChange={() => toggleSelectLearner(s.id)}
                          className="h-4 w-4 rounded border-slate-300 accent-[#C81E2B]"
                        />
                      </div>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-[#F5F6F8] text-xs font-semibold text-[#14161A]">
                        {s.avatar}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#14161A]">{s.name}</p>
                        <p className="truncate text-xs text-[#687080]">
                          {s.role} · {s.batchId}
                        </p>
                      </div>
                    </div>
                    <LearnerStatusBadge status={s.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="block text-[11px] text-[#687080]">Time &amp; Pace</span>
                      <span className="font-mono font-medium text-[#14161A]">
                        {formatHours(s.timeSpentMinutes)}
                        {paceLabel ? ` · ${paceLabel}` : ''}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] text-[#687080]">Quiz Pass</span>
                      <span
                        className={`font-mono font-semibold ${
                          firstTry > 0
                            ? belowThreshold
                              ? 'text-[#C81E2B]'
                              : 'text-[#16A34A]'
                            : 'text-[#687080]'
                        }`}
                      >
                        {firstTry > 0 ? `${firstTry}%` : '—'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between font-mono text-[11px] mb-1 tabular-nums">
                      <span className="text-[#687080]">
                        {done}/{releasedCount} ch
                      </span>
                      <span className="font-semibold text-[#14161A]">{pct}%</span>
                    </div>
                    <ProgressMeter value={pct} label={`${s.name} completion`} />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <CertificateBadge status={s.certificateStatus} />
                      <PracticalBadge status={s.practicalStatus} />
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStudentId(s.id);
                      }}
                      className="h-8 rounded-lg border border-slate-200/90 bg-[#F5F6F8] px-3 text-xs font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B] transition-colors"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ── Slide-Over Learner Dossier Drawer ── */}
      <AnimatePresence>
        {selectedStudent && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setSelectedStudentId(null)}
              className="fixed inset-0 bg-slate-900/35 backdrop-blur-sm"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label={`${selectedStudent.name} learner dossier`}
              initial={reduceMotion ? { opacity: 0 } : { x: '100%' }}
              animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { x: '100%' }}
              transition={{ duration: reduceMotion ? 0.01 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white border-l border-slate-200 shadow-2xl"
            >
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 sm:px-6 py-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-[#14161A]">
                  {selectedStudent.avatar}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-semibold text-[#14161A]">{selectedStudent.name}</h2>
                    <LearnerStatusBadge status={selectedStudent.status} />
                  </div>
                  <p className="truncate text-xs text-slate-600">
                    {selectedStudent.role} · {selectedStudent.batchId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                aria-label="Close learner dossier"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
              {/* Metadata Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-[#6B7280]">Progress</p>
                  <p className="mt-1 text-lg font-semibold text-[#14161A] tabular-nums">
                    {selectedStudent.progress['gdt-fundamentals'] ?? 0}%
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-[#6B7280]">Quiz avg</p>
                  <p
                    className={`mt-1 text-lg font-semibold tabular-nums ${
                      (selectedStudent.scores['gdt-fundamentals'] ?? 0) >= policies.passPercentage
                        ? 'text-emerald-700'
                        : 'text-[#C81E2B]'
                    }`}
                  >
                    {(selectedStudent.scores['gdt-fundamentals'] ?? 0) > 0
                      ? `${selectedStudent.scores['gdt-fundamentals']}%`
                      : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-[#6B7280]">Time spent</p>
                  <p className="mt-1 text-lg font-semibold text-[#14161A] tabular-nums">
                    {formatHours(selectedStudent.timeSpentMinutes)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-[#6B7280]">Attempts</p>
                  <p className="mt-1 text-lg font-semibold text-[#14161A] tabular-nums">
                    {selectedStudent.quizAttempts}
                  </p>
                </div>
              </div>

              {/* Contact & Enrollment Meta */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Student Email</span>
                  <span className="font-semibold text-slate-900">{selectedStudent.email}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Training Batch</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {selectedStudent.batchId}
                  </span>
                </div>
                <div className="flex justify-between gap-2 items-center">
                  <span className="text-slate-600">Practical Evaluation</span>
                  <PracticalBadge status={selectedStudent.practicalStatus} />
                </div>
                <div className="flex justify-between gap-2 items-center">
                  <span className="text-slate-600">Certificate Status</span>
                  <CertificateBadge status={selectedStudent.certificateStatus} />
                </div>
                {selectedStudent.certificateId && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600">Certificate ID</span>
                    <span className="font-mono font-bold text-slate-900">{selectedStudent.certificateId}</span>
                  </div>
                )}
              </div>

              {/* Admin Action Controls */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <p className="text-xs font-medium text-[#6B7280]">
                  Administrative actions
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedStudent.practicalStatus !== 'verified' && (
                    <button
                      type="button"
                      onClick={() => {
                        verifyPractical(selectedStudent.id);
                        setNotice(`Marked practical evaluation verified for ${selectedStudent.name}.`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition-colors"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Verify Practical
                    </button>
                  )}

                  {selectedStudent.certificateStatus === 'pending_approval' && (
                    <button
                      type="button"
                      onClick={() => {
                        updateCertificateStatus(selectedStudent.id, 'issued');
                        setNotice(`Issued ACQE certificate for ${selectedStudent.name}.`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#14161A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#C81E2B] transition-colors"
                    >
                      <Award className="h-3.5 w-3.5" strokeWidth={1.5} /> Issue Certificate
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      resetStudentQuizAttempt(selectedStudent.id);
                      setNotice(`Granted additional quiz reattempt for ${selectedStudent.name}.`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-[#14161A] hover:bg-[#F5F6F8] transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#687080]" strokeWidth={1.5} /> Reset Quiz Attempt
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportSingleStudent(selectedStudent)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-[#14161A] hover:bg-[#F5F6F8] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5 text-[#687080]" strokeWidth={1.5} /> Transcript (.csv)
                  </button>
                </div>
              </div>

              {/* Unit 1 Chapter-by-Chapter Matrix */}
              <div>
                <h3 className="text-sm font-bold text-slate-900">Unit 1 Chapter Matrix (Ch 01–09)</h3>
                <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {activeCourse.lessons.map((lesson, idx) => {
                    const chNum = idx + 1;
                    const done = (selectedStudent.completedLessons['gdt-fundamentals'] ?? []).includes(chNum);
                    const chScore = selectedStudent.chapterScores[chNum];
                    const isLocked = lesson.state === 'locked';
                    const failedThreshold = typeof chScore === 'number' && chScore < policies.passPercentage;

                    return (
                      <div key={lesson.no} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="font-mono text-[11px] font-bold text-slate-500 w-5">{lesson.no}</span>
                          <span className="truncate font-medium text-slate-800">{lesson.title}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 tabular-nums">
                          {isLocked ? (
                            <span className="text-[11px] text-slate-500">Coming soon</span>
                          ) : done ? (
                            <>
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                Done
                              </span>
                              <span
                                className={`w-10 text-right font-bold ${
                                  failedThreshold ? 'text-[#C81E2B]' : 'text-emerald-700'
                                }`}
                              >
                                {typeof chScore === 'number' ? `${chScore}%` : '—'}
                              </span>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-500">Pending</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tutor Support Notes (Admin & Tutor only) */}
              <div>
                <h3 className="text-sm font-bold text-slate-900">Tutor Support Notes</h3>
                {(() => {
                  const notes = tutorNotes.filter((n) => n.studentId === selectedStudent.id);
                  if (notes.length === 0) {
                    return (
                      <p className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3.5 py-3 text-xs text-slate-500">
                        No tutor support notes recorded for this student yet.
                      </p>
                    );
                  }
                  return (
                    <div className="mt-2.5 space-y-2">
                      {notes.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="font-semibold text-slate-800">{n.author}</span>
                            <span>{n.createdAt}</span>
                          </div>
                          <p className="mt-1 text-slate-700 leading-relaxed">{n.note}</p>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* Activity Timeline */}
              <div>
                <h3 className="text-sm font-bold text-slate-900">Verified Activity Timeline</h3>
                <div className="mt-3 space-y-2.5">
                  {selectedStudent.activity.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 text-xs"
                    >
                      <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <div>
                        <p className="font-semibold text-slate-900">{item.label}</p>
                        <p className="text-[11px] text-slate-600">{item.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ── Enroll New Learner Modal ── */}
      <AnimatePresence>
        {enrollOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={closeEnrollModal}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Enroll new learner"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 6 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 4 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-medium text-[#C81E2B]">
                  Student enrollment
                </span>
                <h2 className="mt-1 text-lg font-semibold text-[#14161A]">Enroll New Student</h2>
              </div>
              <button
                type="button"
                onClick={closeEnrollModal}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleEnrollSubmit} className="mt-5 space-y-4">
              {formError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-[#C81E2B]">
                  {formError}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="enroll-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="enroll-name"
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Aditya Kulkarni"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-[#C81E2B]"
                  />
                </div>
                <div>
                  <label htmlFor="enroll-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Student Email
                  </label>
                  <input
                    id="enroll-email"
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="name@accurategauging.com"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-[#C81E2B]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="enroll-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Role / Track Focus
                  </label>
                  <input
                    id="enroll-role"
                    type="text"
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value)}
                    placeholder="e.g. Quality Inspector"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-[#C81E2B]"
                  />
                </div>
                <div>
                  <label htmlFor="enroll-batch" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Training Batch
                  </label>
                  <select
                    id="enroll-batch"
                    value={formBatch}
                    onChange={(e) => setFormBatch(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#C81E2B]"
                  >
                    {trainingBatches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.id} ({b.mode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200/80 pt-4">
                <button
                  type="button"
                  onClick={closeEnrollModal}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-[#4E5563] hover:bg-[#F5F6F8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-[#14161A] px-5 text-xs font-medium text-white hover:bg-[#C81E2B] transition-colors"
                >
                  Enroll Student
                </button>
              </div>
            </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ManagerStudentsPage() {
  return (
    <Suspense fallback={<TableWorkspaceSkeleton />}>
      <StudentProgressWorkspace />
    </Suspense>
  );
}

