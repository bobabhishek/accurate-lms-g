'use client';

import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Filter,
  GraduationCap,
  HelpCircle,
  History,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { catalogCourses, trainingBatches, type VideoLanguage } from '../lib/data';
import { useManagerStore } from '../lib/manager-store';
import {
  formatLanguageLabel,
  formatQaDate,
  formatQaTimestamp,
  getAdminQuestionDetail,
  getAdminQuestionsSummary,
  listAdminQuestions,
  type AdminQuestionsSummaryResponse,
  type ModerationStatus,
  type QuestionContextFilter,
  type QuestionItem,
  type QuestionSortBy,
  type QuestionSource,
  type QuestionStatus,
  type RoutingStatus,
} from '../lib/questions-api';
import { QuestionStatusBadge } from './QuestionStatusBadge';
import { Badge } from './ui/badge';
import { Card } from './ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './ui/table';

type ActiveStatKey = 'all' | 'open' | 'answered' | 'resolved' | 'unassigned' | 'pending_review';
const PAGE_SIZE = 15;

export default function AdminQaOversightCard() {
  const { tutors } = useManagerStore();
  const [summary, setSummary] = useState<AdminQuestionsSummaryResponse | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [activeStat, setActiveStat] = useState<ActiveStatKey>('all');
  const [courseFilter, setCourseFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState<QuestionSource | ''>('');
  const [contextFilter, setContextFilter] = useState<QuestionContextFilter | ''>('');
  const [lessonFilter, setLessonFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<QuestionStatus | ''>('');
  const [moderationFilter, setModerationFilter] = useState<ModerationStatus | ''>('');
  const [routingFilter, setRoutingFilter] = useState<RoutingStatus | ''>('');
  const [languageFilter, setLanguageFilter] = useState<VideoLanguage | ''>('');
  const [instructorFilter, setInstructorFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<QuestionSortBy>('newest');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [offset, setOffset] = useState(0);

  // Detail modal
  const [detailQuestion, setDetailQuestion] = useState<QuestionItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const listSeqRef = useRef(0);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setOffset(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const activeCoursesWithoutInstructor = useMemo(() => {
    const assignedSet = new Set(tutors.flatMap((t) => t.assignedCourseIds));
    return catalogCourses.filter((c) => c.status === 'active' && !assignedSet.has(c.id));
  }, [tutors]);

  const comingSoonCoursesWithoutInstructor = useMemo(() => {
    const assignedSet = new Set(tutors.flatMap((t) => t.assignedCourseIds));
    return catalogCourses.filter((c) => c.status !== 'active' && !assignedSet.has(c.id));
  }, [tutors]);

  const courseTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of catalogCourses) {
      map.set(c.id, c.shortTitle || c.title);
    }
    return map;
  }, []);

  const tutorNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of tutors) {
      map.set(t.id, t.name);
    }
    return map;
  }, [tutors]);

  const availableLessons = useMemo(() => {
    const targetCourses = courseFilter
      ? catalogCourses.filter((c) => c.id === courseFilter)
      : catalogCourses.filter((c) => c.status === 'active');
    return targetCourses.flatMap((c) =>
      c.lessons.map((l) => ({ courseId: c.id, no: l.no, title: l.title })),
    );
  }, [courseFilter]);

  useEffect(() => {
    if (lessonFilter && !availableLessons.some((l) => l.no === lessonFilter)) {
      setLessonFilter('');
    }
  }, [availableLessons, lessonFilter]);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    setError(null);
    try {
      const sumRes = await getAdminQuestionsSummary();
      setSummary(sumRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Q&A summary.');
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    const seq = ++listSeqRef.current;
    const controller = new AbortController();
    setLoadingList(true);
    try {
      const res = await listAdminQuestions({
        course_id: courseFilter || undefined,
        batch_id: batchFilter || undefined,
        source: sourceFilter,
        context: contextFilter,
        lesson_id: lessonFilter || undefined,
        video_language: languageFilter,
        status: statusFilter,
        moderation_status: moderationFilter,
        routing_status: routingFilter,
        instructor_id: instructorFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        search: debouncedSearch || undefined,
        sort_by: sortBy,
        limit: PAGE_SIZE,
        offset,
        signal: controller.signal,
      });
      if (seq !== listSeqRef.current) return;
      setQuestions(res.items);
      setTotal(res.total);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (seq !== listSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load Q&A records.');
    } finally {
      if (seq === listSeqRef.current) setLoadingList(false);
    }
    return () => controller.abort();
  }, [
    batchFilter,
    contextFilter,
    courseFilter,
    dateFrom,
    dateTo,
    debouncedSearch,
    instructorFilter,
    languageFilter,
    lessonFilter,
    moderationFilter,
    offset,
    routingFilter,
    sortBy,
    sourceFilter,
    statusFilter,
  ]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const applyStatPreset = (key: ActiveStatKey) => {
    setActiveStat(key);
    setStatusFilter('');
    setRoutingFilter('');
    setModerationFilter('');
    if (key === 'open' || key === 'answered' || key === 'resolved') {
      setStatusFilter(key);
    } else if (key === 'unassigned') {
      setRoutingFilter('unassigned');
    } else if (key === 'pending_review') {
      setModerationFilter('pending_review');
    }
    setOffset(0);
  };

  const clearAllFilters = () => {
    setActiveStat('all');
    setCourseFilter('');
    setBatchFilter('');
    setSourceFilter('');
    setContextFilter('');
    setLessonFilter('');
    setStatusFilter('');
    setModerationFilter('');
    setRoutingFilter('');
    setLanguageFilter('');
    setInstructorFilter('');
    setDateFrom('');
    setDateTo('');
    setSortBy('newest');
    setSearchInput('');
    setDebouncedSearch('');
    setOffset(0);
  };

  const hasActiveFilters = Boolean(
    courseFilter ||
      batchFilter ||
      sourceFilter ||
      contextFilter ||
      lessonFilter ||
      statusFilter ||
      moderationFilter ||
      routingFilter ||
      languageFilter ||
      instructorFilter ||
      dateFrom ||
      dateTo ||
      debouncedSearch ||
      sortBy !== 'newest',
  );

  const openDetailModal = async (questionId: string) => {
    setDetailLoading(true);
    try {
      const full = await getAdminQuestionDetail(questionId);
      setDetailQuestion(full);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversation detail.');
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.6} />
          <div>
            <h2 className="text-base font-semibold text-[#14161A]">
              Q&amp;A Routing &amp; Operational Oversight
            </h2>
            <p className="text-xs text-[#687080]">
              Click any metric card to filter global Q&amp;A records. Read-only oversight (Personal
              Notes are never accessible).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadSummary();
            void loadQuestions();
          }}
          disabled={loadingSummary || loadingList}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-[#4E5563] hover:bg-slate-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loadingSummary || loadingList ? 'animate-spin' : ''}`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <p className="text-xs font-medium text-[#C81E2B]" role="alert">
          {error}
        </p>
      )}

      {/* Interactive Statistic Cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {(
            [
              { key: 'all', label: 'Total Questions', value: summary.total_questions, accent: 'text-[#14161A]' },
              { key: 'open', label: 'Open / Awaiting', value: summary.open_questions, accent: 'text-[#C81E2B]' },
              { key: 'answered', label: 'Answered', value: summary.answered_questions, accent: 'text-sky-700' },
              { key: 'resolved', label: 'Resolved', value: summary.resolved_questions, accent: 'text-emerald-700' },
              { key: 'unassigned', label: 'Unassigned', value: summary.unassigned_questions, accent: 'text-amber-700' },
              { key: 'pending_review', label: 'Pending Review', value: summary.pending_moderation_questions, accent: 'text-amber-700' },
            ] as const
          ).map((card) => {
            const active = activeStat === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => applyStatPreset(card.key)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? 'border-[#14161A] bg-white ring-1 ring-[#14161A]/15'
                    : 'border-slate-200/80 bg-[#F9FAFB] hover:bg-white'
                }`}
              >
                <p className="text-[11px] font-medium text-[#687080]">{card.label}</p>
                <p className={`mt-1 text-lg font-semibold tabular-nums ${card.accent}`}>
                  {card.value}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Active vs Coming-Soon Course Assignment Status */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/80 bg-[#F9FAFB] px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#14161A]">Active courses missing tutor:</span>
          {activeCoursesWithoutInstructor.length === 0 ? (
            <Badge variant="neutral">None (all active courses assigned)</Badge>
          ) : (
            activeCoursesWithoutInstructor.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800"
              >
                <AlertTriangle className="h-3 w-3" />
                {c.shortTitle}
              </span>
            ))
          )}
        </div>
        {comingSoonCoursesWithoutInstructor.length > 0 && (
          <span className="text-[11px] text-[#687080]">
            ({comingSoonCoursesWithoutInstructor.length} coming-soon catalog tracks not yet active)
          </span>
        )}
      </div>

      {/* Clean Primary Filter Toolbar + Expandable Advanced Filters */}
      <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-[#F9FAFB] p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#687080]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by learner, topic, or question content…"
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-[#14161A] placeholder:text-[#8E96A4] focus:border-[#14161A] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setOffset(0);
              }}
              aria-label="Filter by course"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">All courses</option>
              {catalogCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortTitle}
                </option>
              ))}
            </select>

            <select
              value={batchFilter}
              onChange={(e) => {
                setBatchFilter(e.target.value);
                setOffset(0);
              }}
              aria-label="Filter by batch"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">All batches</option>
              {trainingBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as QuestionStatus | '');
                setActiveStat('all');
                setOffset(0);
              }}
              aria-label="Filter by lifecycle status"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">All lifecycle</option>
              <option value="open">Open / Awaiting</option>
              <option value="answered">Answered</option>
              <option value="resolved">Resolved</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as QuestionSortBy);
                setOffset(0);
              }}
              aria-label="Sort oversight table"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#14161A]"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="recently_updated">Recently updated</option>
              <option value="awaiting_response">Awaiting response first</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAdvanced((p) => !p)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
                showAdvanced
                  ? 'border-[#14161A] bg-[#14161A] text-white'
                  : 'border-slate-200 bg-white text-[#14161A] hover:bg-slate-50'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>More Filters</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#14161A] hover:bg-slate-50"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 gap-2 border-t border-slate-200/70 pt-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            <select
              value={instructorFilter}
              onChange={(e) => {
                setInstructorFilter(e.target.value);
                setOffset(0);
              }}
              aria-label="Filter by assigned instructor"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="">All instructors</option>
              {tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value as QuestionSource | '');
                setOffset(0);
              }}
              aria-label="Filter by source"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="">All sources</option>
              <option value="in_video">In-Video</option>
              <option value="batch_qa">Batch Q&amp;A</option>
            </select>

            <select
              value={contextFilter}
              onChange={(e) => {
                setContextFilter(e.target.value as QuestionContextFilter | '');
                setOffset(0);
              }}
              aria-label="Filter by context"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="">All contexts</option>
              <option value="timestamp_specific">Timestamp</option>
              <option value="general_lesson">General Lesson</option>
              <option value="general_batch">General Batch</option>
            </select>

            <select
              value={lessonFilter}
              onChange={(e) => {
                setLessonFilter(e.target.value);
                setOffset(0);
              }}
              aria-label="Filter by chapter"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="">All chapters</option>
              {availableLessons.map((l) => (
                <option key={`${l.courseId}-${l.no}`} value={l.no}>
                  Ch {l.no}: {l.title}
                </option>
              ))}
            </select>

            <select
              value={languageFilter}
              onChange={(e) => {
                setLanguageFilter(e.target.value as VideoLanguage | '');
                setOffset(0);
              }}
              aria-label="Filter by language"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="">All languages</option>
              <option value="en">English</option>
              <option value="kn">Kannada</option>
              <option value="mr">Marathi</option>
            </select>

            <select
              value={moderationFilter}
              onChange={(e) => {
                setModerationFilter(e.target.value as ModerationStatus | '');
                setActiveStat('all');
                setOffset(0);
              }}
              aria-label="Filter by moderation status"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="">All moderation</option>
              <option value="pending_review">Pending review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="unscreened">Unscreened</option>
            </select>

            <select
              value={routingFilter}
              onChange={(e) => {
                setRoutingFilter(e.target.value as RoutingStatus | '');
                setActiveStat('all');
                setOffset(0);
              }}
              aria-label="Filter by routing status"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="">All routing</option>
              <option value="assigned">Assigned</option>
              <option value="assigned_group">Assigned group</option>
              <option value="unassigned">Unassigned</option>
            </select>

            <div className="grid grid-cols-2 gap-1.5 min-w-0">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setOffset(0);
                }}
                aria-label="From date"
                className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[11px]"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setOffset(0);
                }}
                aria-label="To date"
                className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-[11px]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Oversight Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Question</TableHead>
              <TableHead>Learner</TableHead>
              <TableHead>Course &amp; Context</TableHead>
              <TableHead>Instructor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Inspect</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loadingList && questions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-xs text-[#687080]">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                  Loading Q&amp;A oversight records…
                </TableCell>
              </TableRow>
            ) : questions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-xs text-[#687080]">
                  No questions match the selected filters.
                </TableCell>
              </TableRow>
            ) : (
              questions.map((q) => {
                const instructorLabel =
                  q.routing_status === 'unassigned'
                    ? 'Unassigned'
                    : q.routing_status === 'assigned_group'
                    ? 'Course Tutor Group'
                    : tutorNameById.get(q.assigned_instructor_id || '') ??
                      q.assigned_instructor_id ??
                      'Assigned';

                return (
                  <TableRow key={q.id}>
                    <TableCell className="max-w-[240px]">
                      <p className="truncate text-xs font-semibold text-[#14161A]">
                        {q.title || q.content}
                      </p>
                      <p className="truncate text-[11px] text-[#687080]">{q.content}</p>
                    </TableCell>
                    <TableCell className="text-xs text-[#14161A]">
                      {q.author_name || q.author_user_id}
                    </TableCell>
                    <TableCell className="text-xs text-[#4E5563]">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-medium text-[#14161A]">
                          {courseTitleById.get(q.course_id) ?? q.course_id}
                        </span>
                        {q.lesson_id && <span>· Ch {q.lesson_id}</span>}
                        {q.video_language && (
                          <span className="rounded bg-slate-100 px-1.5 text-[10px]">
                            {formatLanguageLabel(q.video_language)}
                          </span>
                        )}
                        {q.timestamp_seconds !== null ? (
                          <span className="rounded bg-slate-100 px-1 text-[10px] tabular-nums">
                            {formatQaTimestamp(q.timestamp_seconds)}
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#687080]">
                            {q.source === 'batch_qa' ? 'General Batch' : 'General Lesson'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#687080]">
                        {q.source === 'in_video' ? 'In-Video' : 'Batch Q&A'}
                        {q.batch_id ? ` · ${q.batch_id}` : ''}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-[#4E5563]">{instructorLabel}</TableCell>
                    <TableCell>
                      <QuestionStatusBadge
                        status={q.status}
                        routingStatus={q.routing_status}
                        moderationStatus={q.moderation_status}
                        needsInstructorReview={Boolean(q.needs_instructor_review)}
                        showModeration={q.source === 'batch_qa'}
                      />
                    </TableCell>
                    <TableCell className="text-[11px] text-[#687080] whitespace-nowrap">
                      {formatQaDate(q.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <button
                        type="button"
                        onClick={() => void openDetailModal(q.id)}
                        disabled={detailLoading}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#14161A] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#C81E2B]" />
                        <span>View</span>
                      </button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between text-xs text-[#687080]">
          <span>
            Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset((p) => Math.max(0, p - PAGE_SIZE))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-[#14161A] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={offset + PAGE_SIZE >= total}
              onClick={() => setOffset((p) => p + PAGE_SIZE)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-[#14161A] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Read-Only Conversation Detail Modal */}
      {detailQuestion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin Question Conversation Detail"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <QuestionStatusBadge
                    status={detailQuestion.status}
                    routingStatus={detailQuestion.routing_status}
                    moderationStatus={detailQuestion.moderation_status}
                    needsInstructorReview={Boolean(detailQuestion.needs_instructor_review)}
                    showModeration={detailQuestion.source === 'batch_qa'}
                  />
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-mono text-[#4E5563]">
                    {detailQuestion.id.slice(0, 8)}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#14161A]">
                  {detailQuestion.title || 'Question Conversation'}
                </h3>
                <p className="text-xs text-[#687080]">
                  Learner:{' '}
                  <strong className="text-[#14161A]">
                    {detailQuestion.author_name || detailQuestion.author_user_id}
                  </strong>{' '}
                  · {courseTitleById.get(detailQuestion.course_id) ?? detailQuestion.course_id}
                  {detailQuestion.lesson_id ? ` · Ch ${detailQuestion.lesson_id}` : ''}
                  {detailQuestion.batch_id ? ` · ${detailQuestion.batch_id}` : ''}
                  {detailQuestion.video_language
                    ? ` · ${formatLanguageLabel(detailQuestion.video_language)}`
                    : ''}
                  {detailQuestion.timestamp_seconds !== null && (
                    <span className="ml-1 inline-flex items-center gap-0.5 font-mono">
                      <Clock className="inline h-3 w-3" />{' '}
                      {formatQaTimestamp(detailQuestion.timestamp_seconds)}
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailQuestion(null)}
                aria-label="Close detail"
                className="rounded-lg p-1.5 text-[#687080] hover:bg-slate-100 hover:text-[#14161A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F9FAFB] p-3.5 text-sm text-[#14161A]">
              <p className="whitespace-pre-wrap break-words">{detailQuestion.content}</p>
              {(detailQuestion.edit_count ?? 0) > 0 && (
                <p className="mt-2 text-[11px] text-[#687080]">
                  Edited {detailQuestion.edit_count}x · Last edited{' '}
                  {detailQuestion.edited_at ? formatQaDate(detailQuestion.edited_at) : ''}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[#687080]">
                Replies ({detailQuestion.replies.length})
              </h4>
              {detailQuestion.replies.length === 0 ? (
                <p className="text-xs text-[#687080]">No replies recorded yet.</p>
              ) : (
                detailQuestion.replies.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-xl border p-3 text-xs ${
                      r.is_instructor_answer
                        ? 'border-sky-200 bg-sky-50/70'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#14161A]">
                        {r.is_instructor_answer && <GraduationCap className="h-3.5 w-3.5 text-sky-700" />}
                        {r.author_name || r.author_user_id} ({r.author_role})
                        {(r.edit_count ?? 0) > 0 && (
                          <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px]">
                            Edited
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-[#687080]">
                        {formatQaDate(r.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[#2C313A]">{r.content}</p>
                  </div>
                ))
              )}
            </div>

            {(detailQuestion.revisions?.length ?? 0) > 0 && (
              <div className="space-y-1.5 border-t border-slate-100 pt-3">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#687080]">
                  <History className="h-3.5 w-3.5" />
                  <span>Revision History ({detailQuestion.revisions!.length})</span>
                </h4>
                <div className="space-y-1.5">
                  {detailQuestion.revisions!.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-lg border border-slate-200/80 bg-[#F9FAFB] px-3 py-2 text-[11px] text-[#4E5563]"
                    >
                      <span className="font-semibold text-[#14161A]">{rev.action}</span> by{' '}
                      {rev.actor_user_id} ({rev.actor_role}) · {formatQaDate(rev.created_at)}
                      {rev.previous_status && (
                        <span className="ml-1">· prev status: {rev.previous_status}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
