'use client';

import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Filter,
  GraduationCap,
  Inbox,
  Layers,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Square,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { catalogCourses, trainingBatches, type VideoLanguage } from '../lib/data';
import { useLmsStore } from '../lib/lms-store';
import {
  addTutorReply,
  bulkReplyTutorQuestions,
  editReply,
  formatLanguageLabel,
  formatQaDate,
  formatQaTimestamp,
  listTutorInbox,
  updateQuestionModeration,
  updateQuestionStatus,
  type ModerationStatus,
  type QuestionContextFilter,
  type QuestionItem,
  type QuestionSortBy,
  type QuestionSource,
  type QuestionStatus,
  type RecurringQuestionGroup,
  type RoutingStatus,
  type TutorBulkReplyResponse,
  type TutorInboxStats,
} from '../lib/questions-api';
import { AdminPageHeader } from './AdminUi';
import { QuestionStatusBadge } from './QuestionStatusBadge';

const EMPTY_STATS: TutorInboxStats = {
  total: 0,
  open_count: 0,
  answered_count: 0,
  resolved_count: 0,
  in_video_count: 0,
  batch_qa_count: 0,
  pending_moderation_count: 0,
};

const PAGE_SIZE = 20;

export default function TutorQuestionInbox() {
  const { user } = useAuth();
  const { tutors } = useLmsStore();

  const assignedCourseIds = useMemo(() => {
    const profile = tutors.find((t) => t.id === user?.id);
    return profile?.assignedCourseIds ?? user?.assignedCourseIds ?? [];
  }, [tutors, user]);

  const assignedCourses = useMemo(
    () => catalogCourses.filter((c) => assignedCourseIds.includes(c.id)),
    [assignedCourseIds],
  );

  const [items, setItems] = useState<QuestionItem[]>([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [stats, setStats] = useState<TutorInboxStats>(EMPTY_STATS);
  const [recurringGroups, setRecurringGroups] = useState<RecurringQuestionGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [courseFilter, setCourseFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState<QuestionSource | ''>('');
  const [contextFilter, setContextFilter] = useState<QuestionContextFilter | ''>('');
  const [lessonFilter, setLessonFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState<VideoLanguage | ''>('');
  const [statusFilter, setStatusFilter] = useState<QuestionStatus | ''>('');
  const [moderationFilter, setModerationFilter] = useState<ModerationStatus | ''>('');
  const [routingFilter, setRoutingFilter] = useState<RoutingStatus | ''>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<QuestionSortBy>('awaiting_response');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [offset, setOffset] = useState(0);

  // Detail & individual reply
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Edit own instructor reply
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editReplyContent, setEditReplyContent] = useState('');
  const [editReplySaving, setEditReplySaving] = useState(false);

  // F-17 Multi-select & One-Go Bulk Reply
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkReplyContent, setBulkReplyContent] = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [bulkResult, setBulkResult] = useState<TutorBulkReplyResponse | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setOffset(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const availableLessons = useMemo(() => {
    const targetCourses = courseFilter
      ? assignedCourses.filter((c) => c.id === courseFilter)
      : assignedCourses;
    return targetCourses.flatMap((c) =>
      c.lessons.map((l) => ({ courseId: c.id, no: l.no, title: l.title })),
    );
  }, [assignedCourses, courseFilter]);

  useEffect(() => {
    if (lessonFilter && !availableLessons.some((l) => l.no === lessonFilter)) {
      setLessonFilter('');
    }
  }, [availableLessons, lessonFilter]);

  const hasActiveFilters = Boolean(
    courseFilter ||
      batchFilter ||
      sourceFilter ||
      contextFilter ||
      lessonFilter ||
      languageFilter ||
      statusFilter ||
      moderationFilter ||
      routingFilter ||
      dateFrom ||
      dateTo ||
      debouncedSearch ||
      sortBy !== 'awaiting_response',
  );

  const clearAllFilters = () => {
    setCourseFilter('');
    setBatchFilter('');
    setSourceFilter('');
    setContextFilter('');
    setLessonFilter('');
    setLanguageFilter('');
    setStatusFilter('');
    setModerationFilter('');
    setRoutingFilter('');
    setDateFrom('');
    setDateTo('');
    setSortBy('awaiting_response');
    setSearchInput('');
    setDebouncedSearch('');
    setOffset(0);
  };

  const loadInbox = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    try {
      const res = await listTutorInbox({
        course_id: courseFilter || undefined,
        batch_id: batchFilter || undefined,
        source: sourceFilter,
        context: contextFilter,
        lesson_id: lessonFilter || undefined,
        video_language: languageFilter,
        status: statusFilter,
        moderation_status: moderationFilter,
        routing_status: routingFilter,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        search: debouncedSearch || undefined,
        sort_by: sortBy,
        limit: PAGE_SIZE,
        offset,
        signal: controller.signal,
      });
      if (seq !== requestSeqRef.current) return;
      setItems(res.items);
      setFilteredTotal(res.total);
      setStats(res.stats);
      setRecurringGroups(res.recurring_groups ?? []);
      setSelectedId((prev) => {
        if (prev && res.items.some((q) => q.id === prev)) return prev;
        return res.items[0]?.id ?? null;
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (seq !== requestSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load Tutor Q&A Inbox.');
    } finally {
      if (seq === requestSeqRef.current) setLoading(false);
    }
    return () => controller.abort();
  }, [
    batchFilter,
    contextFilter,
    courseFilter,
    dateFrom,
    dateTo,
    debouncedSearch,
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
    void loadInbox();
  }, [loadInbox]);

  const selectedQuestion = useMemo(
    () => items.find((q) => q.id === selectedId) ?? null,
    [items, selectedId],
  );

  const selectedCourse = useMemo(
    () =>
      selectedQuestion
        ? catalogCourses.find((c) => c.id === selectedQuestion.course_id) ?? null
        : null,
    [selectedQuestion],
  );

  const selectedLesson = useMemo(() => {
    if (!selectedQuestion?.lesson_id || !selectedCourse) return null;
    return (
      selectedCourse.lessons.find(
        (l) =>
          l.no === selectedQuestion.lesson_id ||
          String(Number(l.no)) === String(Number(selectedQuestion.lesson_id)),
      ) ?? null
    );
  }, [selectedCourse, selectedQuestion]);

  const selectedBatch = useMemo(
    () =>
      selectedQuestion?.batch_id
        ? trainingBatches.find((b) => b.id === selectedQuestion.batch_id) ?? null
        : null,
    [selectedQuestion],
  );

  // Recurring lookup map
  const recurringByQuestionId = useMemo(() => {
    const map = new Map<string, RecurringQuestionGroup>();
    for (const g of recurringGroups) {
      for (const qid of g.question_ids) {
        if (!map.has(qid)) map.set(qid, g);
      }
    }
    return map;
  }, [recurringGroups]);

  // Selection helpers
  const visibleIds = useMemo(() => items.map((q) => q.id), [items]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedBulkIds.includes(id));

  const selectedQuestionsForBulk = useMemo(
    () => items.filter((q) => selectedBulkIds.includes(q.id)),
    [items, selectedBulkIds],
  );
  const selectedDistinctLearners = useMemo(
    () => new Set(selectedQuestionsForBulk.map((q) => q.author_user_id)).size,
    [selectedQuestionsForBulk],
  );

  const toggleBulkItem = (questionId: string) => {
    setBulkResult(null);
    setBulkError(null);
    setSelectedBulkIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId],
    );
  };

  const toggleSelectAllVisible = () => {
    setBulkResult(null);
    setBulkError(null);
    if (allVisibleSelected) {
      setSelectedBulkIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedBulkIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const selectRecurringGroup = (group: RecurringQuestionGroup) => {
    setBulkResult(null);
    setBulkError(null);
    setSelectedBulkIds(group.question_ids);
    setBulkMode(true);
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBulkIds.length === 0) {
      setBulkError('Select at least one question to send a bulk reply.');
      return;
    }
    const cleaned = bulkReplyContent.trim();
    if (!cleaned) {
      setBulkError('Please write an instructor answer before submitting.');
      return;
    }
    setBulkSubmitting(true);
    setBulkError(null);
    setBulkResult(null);
    try {
      const res = await bulkReplyTutorQuestions(selectedBulkIds, cleaned);
      setBulkResult(res);
      if (res.succeeded_count > 0) {
        setBulkReplyContent('');
        setSelectedBulkIds([]);
        void loadInbox();
      }
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : 'Unable to send bulk reply.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuestion) return;
    const cleaned = replyContent.trim();
    if (!cleaned) {
      setActionError('Please write an answer before submitting.');
      return;
    }
    setReplySubmitting(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await addTutorReply(selectedQuestion.id, cleaned);
      setItems((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      setReplyContent('');
      setActionSuccess('Answer published to the authorized learner/batch.');
      void loadInbox();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to submit answer.');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleSaveEditReply = async (questionId: string, replyId: string) => {
    if (!selectedQuestion) return;
    const cleaned = editReplyContent.trim();
    if (!cleaned) {
      setActionError('Reply content cannot be empty.');
      return;
    }
    setEditReplySaving(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await editReply(questionId, replyId, selectedQuestion.course_id, cleaned);
      setItems((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      setEditingReplyId(null);
      setEditReplyContent('');
      setActionSuccess('Instructor answer updated.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update reply.');
    } finally {
      setEditReplySaving(false);
    }
  };

  const handleModeration = async (
    questionId: string,
    moderationStatus: 'approved' | 'rejected',
  ) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await updateQuestionModeration(questionId, moderationStatus);
      setItems((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      setActionSuccess(
        moderationStatus === 'approved'
          ? 'Batch question approved and visible to authorized batch members.'
          : 'Batch question rejected and hidden from batch peers.',
      );
      void loadInbox();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update moderation.');
    }
  };

  const handleStatusChange = async (question: QuestionItem, nextStatus: QuestionStatus) => {
    setActionError(null);
    try {
      const updated = await updateQuestionStatus(question.id, question.course_id, nextStatus);
      setItems((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      void loadInbox();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const lessonViewHref = useMemo(() => {
    if (!selectedQuestion?.lesson_id) return null;
    const base = `/courses/${encodeURIComponent(selectedQuestion.course_id)}/lesson/${encodeURIComponent(selectedQuestion.lesson_id)}/`;
    const qp = new URLSearchParams();
    if (selectedQuestion.timestamp_seconds !== null) {
      qp.set('t', String(selectedQuestion.timestamp_seconds));
    }
    if (selectedQuestion.video_language) {
      qp.set('lang', String(selectedQuestion.video_language));
    }
    const qs = qp.toString();
    return qs ? `${base}?${qs}` : base;
  }, [selectedQuestion]);

  const applyStatFilter = (key: 'all' | 'open' | 'answered' | 'in_video' | 'batch_qa' | 'pending_review') => {
    setStatusFilter('');
    setSourceFilter('');
    setModerationFilter('');
    if (key === 'open' || key === 'answered') setStatusFilter(key);
    else if (key === 'in_video' || key === 'batch_qa') setSourceFilter(key);
    else if (key === 'pending_review') setModerationFilter('pending_review');
    setOffset(0);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-8 sm:py-6 lg:px-10 space-y-4">
      <AdminPageHeader
        eyebrow="Tutor console · Unified Q&A Inbox (F-17)"
        title={
          <>
            Instructor <span className="text-[#C81E2B]">Q&amp;A Inbox</span>
          </>
        }
        description="Unified inbox for private In-Video and Batch Q&A questions across your assigned courses. Identify recurring doubts and send one-go replies."
      />

      {/* Interactive Global Scope Metric Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            { key: 'all', label: 'Total Assigned', value: stats.total, accent: 'text-[#14161A]', active: !statusFilter && !sourceFilter && !moderationFilter },
            { key: 'open', label: 'Awaiting Reply', value: stats.open_count, accent: 'text-[#C81E2B]', active: statusFilter === 'open' },
            { key: 'answered', label: 'Answered', value: stats.answered_count, accent: 'text-sky-700', active: statusFilter === 'answered' },
            { key: 'in_video', label: 'In-Video', value: stats.in_video_count, accent: 'text-[#14161A]', active: sourceFilter === 'in_video' },
            { key: 'batch_qa', label: 'Batch Q&A', value: stats.batch_qa_count, accent: 'text-[#14161A]', active: sourceFilter === 'batch_qa' },
            { key: 'pending_review', label: 'Pending Review', value: stats.pending_moderation_count, accent: 'text-amber-700', active: moderationFilter === 'pending_review' },
          ] as const
        ).map((stat) => (
          <button
            key={stat.key}
            type="button"
            onClick={() => applyStatFilter(stat.key)}
            className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
              stat.active
                ? 'border-[#14161A] bg-white ring-1 ring-[#14161A]/15'
                : 'border-slate-200/90 bg-white hover:border-slate-300'
            }`}
          >
            <p className="text-[11px] font-medium text-[#687080]">{stat.label}</p>
            <p className={`mt-0.5 text-lg font-semibold tabular-nums ${stat.accent}`}>{stat.value}</p>
          </button>
        ))}
      </div>

      {/* Recurring Questions Banner */}
      {recurringGroups.length > 0 && (
        <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#14161A]">
              <Layers className="h-4 w-4 text-[#C81E2B]" />
              <span>Recurring Questions Detected ({recurringGroups.length} topic groups)</span>
            </div>
            <span className="text-[11px] text-[#4E5563]">
              Select a recurring group to reply to all matching learners in one go
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {recurringGroups.slice(0, 6).map((group) => (
              <div
                key={group.group_key}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <span className="font-medium text-[#14161A] max-w-[220px] truncate">
                  {group.representative_title}
                </span>
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 tabular-nums">
                  {group.question_count} Qs · {group.distinct_learner_count} learners
                </span>
                <button
                  type="button"
                  onClick={() => selectRecurringGroup(group)}
                  className="rounded bg-[#14161A] px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-[#C81E2B]"
                >
                  Select group
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-white p-3.5">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#687080]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by learner name, topic, or question content…"
              className="w-full rounded-lg border border-slate-200 bg-[#F9FAFB] py-2 pl-8 pr-3 text-xs text-[#14161A] placeholder:text-[#8E96A4] focus:border-[#14161A] focus:bg-white focus:outline-none"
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
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#14161A]"
            >
              <option value="">All assigned courses</option>
              {assignedCourses.map((c) => (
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
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#14161A]"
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
                setOffset(0);
              }}
              aria-label="Filter by lifecycle status"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#14161A]"
            >
              <option value="">All statuses</option>
              <option value="open">Awaiting Reply</option>
              <option value="answered">Answered</option>
              <option value="resolved">Resolved</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as QuestionSortBy);
                setOffset(0);
              }}
              aria-label="Sort questions"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#14161A]"
            >
              <option value="awaiting_response">Sort: Awaiting response first</option>
              <option value="newest">Sort: Newest first</option>
              <option value="oldest">Sort: Oldest first</option>
              <option value="recently_updated">Sort: Recently updated</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAdvancedFilters((p) => !p)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
                showAdvancedFilters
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
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-[#14161A] hover:bg-slate-100"
              >
                Clear All
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadInbox()}
              disabled={loading}
              aria-label="Refresh inbox"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#4E5563] hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {showAdvancedFilters && (
          <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value as QuestionSource | '');
                setOffset(0);
              }}
              aria-label="Filter by source"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs text-[#14161A]"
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
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs text-[#14161A]"
            >
              <option value="">All contexts</option>
              <option value="timestamp_specific">Timestamp-specific</option>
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
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs text-[#14161A]"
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
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs text-[#14161A]"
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
                setOffset(0);
              }}
              aria-label="Filter by moderation status"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs text-[#14161A]"
            >
              <option value="">Moderation: Any</option>
              <option value="pending_review">Pending review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="unscreened">Unscreened (Private)</option>
            </select>

            <select
              value={routingFilter}
              onChange={(e) => {
                setRoutingFilter(e.target.value as RoutingStatus | '');
                setOffset(0);
              }}
              aria-label="Filter by routing status"
              className="h-8 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs text-[#14161A]"
            >
              <option value="">Routing: Any</option>
              <option value="assigned">Assigned</option>
              <option value="assigned_group">Assigned group</option>
              <option value="unassigned">Unassigned</option>
            </select>

            <div className="grid grid-cols-2 gap-1.5 min-w-0 sm:col-span-2">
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

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#687080]">
          <span>
            Showing <strong className="text-[#14161A]">{items.length}</strong> of{' '}
            <strong className="text-[#14161A]">{filteredTotal}</strong> matching questions
          </span>
          <span>Metric cards show global totals across your assigned courses.</span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-[#C81E2B]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadInbox()}
            className="rounded-md border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#C81E2B] hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Bulk Selection Bar */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAllVisible}
              className="inline-flex items-center gap-1.5 font-medium text-[#14161A] hover:text-[#C81E2B]"
            >
              {allVisibleSelected ? (
                <CheckSquare className="h-4 w-4 text-[#C81E2B]" />
              ) : (
                <Square className="h-4 w-4 text-[#687080]" />
              )}
              <span>Select all visible ({items.length})</span>
            </button>

            {selectedBulkIds.length > 0 && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-[#14161A] tabular-nums">
                {selectedBulkIds.length} selected ({selectedDistinctLearners} learners)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedBulkIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBulkIds([]);
                    setBulkMode(false);
                    setBulkResult(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4E5563] hover:bg-slate-50"
                >
                  Clear selection
                </button>
                <button
                  type="button"
                  onClick={() => setBulkMode(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E2B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A91823]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Preview bulk reply ({selectedBulkIds.length})</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Two-Pane Master-Detail Layout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Pane: Question List with Checkboxes */}
        <div className="space-y-2 lg:col-span-5 lg:max-h-[680px] lg:overflow-y-auto lg:pr-1">
          {loading && items.length === 0 ? (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs text-[#687080]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading assigned questions…
            </div>
          ) : !error && items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
              <Inbox className="mx-auto h-7 w-7 text-[#687080]" />
              <p className="mt-2 text-sm font-semibold text-[#14161A]">
                {hasActiveFilters ? 'No questions match your filters' : 'No questions in inbox'}
              </p>
              <p className="mt-1 text-xs text-[#687080]">
                {hasActiveFilters
                  ? 'Try clearing or broadening your search and filter criteria.'
                  : 'Questions submitted by learners in your assigned courses will appear here.'}
              </p>
            </div>
          ) : items.length === 0 ? null : (
            <>
              {items.map((q) => {
                const active = !bulkMode && q.id === selectedId;
                const checked = selectedBulkIds.includes(q.id);
                const recurring = recurringByQuestionId.get(q.id);

                return (
                  <div
                    key={q.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                      active
                        ? 'border-[#14161A] bg-white ring-1 ring-[#14161A]/15'
                        : checked
                        ? 'border-[#C81E2B]/50 bg-rose-50/30'
                        : 'border-slate-200/90 bg-white hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleBulkItem(q.id)}
                      aria-label={`Select question ${q.title || q.content}`}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-[#C81E2B] focus:ring-[#C81E2B]"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        setBulkMode(false);
                        setSelectedId(q.id);
                        setActionError(null);
                        setActionSuccess(null);
                        setEditingReplyId(null);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#4E5563]">
                          {q.source === 'in_video' ? (
                            <>
                              <Lock className="h-3 w-3 text-[#C81E2B]" />
                              In-Video
                            </>
                          ) : (
                            <>
                              <Users className="h-3 w-3 text-sky-700" />
                              Batch Q&amp;A
                            </>
                          )}
                        </span>
                        <span className="text-[11px] text-[#687080]">
                          {formatQaDate(q.created_at)}
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs font-semibold text-[#14161A] line-clamp-1">
                        {q.title || q.content}
                      </p>
                      <p className="mt-0.5 text-xs text-[#4E5563] line-clamp-2">{q.content}</p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[11px] font-medium text-[#687080]">
                          {q.author_name || q.author_user_id}
                          {q.lesson_id ? ` · Ch ${q.lesson_id}` : ''}
                          {q.batch_id ? ` · ${q.batch_id}` : ''}
                        </span>
                        <QuestionStatusBadge
                          status={q.status}
                          routingStatus={q.routing_status}
                          moderationStatus={q.moderation_status}
                          needsInstructorReview={Boolean(q.needs_instructor_review)}
                          showModeration={q.source === 'batch_qa'}
                        />
                      </div>

                      {recurring && (
                        <div className="mt-1.5">
                          <span className="inline-flex items-center gap-1 rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                            <Layers className="h-2.5 w-2.5" />
                            Recurring: {recurring.representative_title}
                          </span>
                        </div>
                      )}
                    </button>
                  </div>
                );
              })}

              {filteredTotal > PAGE_SIZE && (
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
                  <button
                    type="button"
                    disabled={offset === 0}
                    onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 font-medium text-[#14161A] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="text-[#687080] tabular-nums">
                    {offset + 1}–{Math.min(offset + PAGE_SIZE, filteredTotal)} of {filteredTotal}
                  </span>
                  <button
                    type="button"
                    disabled={offset + PAGE_SIZE >= filteredTotal}
                    onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 font-medium text-[#14161A] disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Pane: Bulk Reply Preview OR Individual Question Detail */}
        <div className="lg:col-span-7 lg:max-h-[680px] lg:overflow-y-auto">
          {bulkMode ? (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-[#14161A]">
                    One-Go Bulk Reply ({selectedBulkIds.length} questions)
                  </h2>
                  <p className="text-xs text-[#687080]">
                    Each selected learner receives an individual instructor reply in their own
                    private or batch conversation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBulkMode(false)}
                  aria-label="Close bulk reply"
                  className="rounded-lg p-1.5 text-[#687080] hover:bg-slate-100 hover:text-[#14161A]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Recipient Preview */}
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200/80 bg-[#F9FAFB] p-3">
                {selectedQuestionsForBulk.length === 0 ? (
                  <p className="text-xs text-[#687080]">No visible questions selected.</p>
                ) : (
                  selectedQuestionsForBulk.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#14161A]">
                          {q.author_name || q.author_user_id} ·{' '}
                          <span className="font-normal text-[#4E5563]">
                            {q.title || q.content}
                          </span>
                        </p>
                        <p className="text-[10px] text-[#687080]">
                          {q.source === 'in_video' ? 'Private In-Video' : 'Batch Q&A'}
                          {q.batch_id ? ` · ${q.batch_id}` : ''}
                          {q.lesson_id ? ` · Ch ${q.lesson_id}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleBulkItem(q.id)}
                        className="shrink-0 text-[11px] font-medium text-[#C81E2B] hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>

              {bulkError && (
                <p className="text-xs font-medium text-[#C81E2B]" role="alert">
                  {bulkError}
                </p>
              )}

              {bulkResult && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 space-y-1"
                >
                  <p className="font-semibold">
                    Bulk Reply Complete: {bulkResult.succeeded_count} succeeded,{' '}
                    {bulkResult.failed_count} failed.
                  </p>
                  <p className="text-[11px]">
                    Every selected learner now has this answer in their own conversation, and each
                    reply can be edited individually.
                  </p>
                </div>
              )}

              <form onSubmit={handleBulkSubmit} className="space-y-3">
                <label
                  htmlFor="bulk-reply-input"
                  className="block text-xs font-semibold text-[#14161A]"
                >
                  Write One Instructor Answer
                </label>
                <textarea
                  id="bulk-reply-input"
                  value={bulkReplyContent}
                  onChange={(e) => {
                    setBulkReplyContent(e.target.value);
                    if (bulkError) setBulkError(null);
                  }}
                  rows={5}
                  maxLength={4000}
                  placeholder="Write a clear explanation to send to all selected learners…"
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-[#14161A] placeholder:text-[#8E96A4] focus:border-[#14161A] focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkMode(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-[#4E5563]"
                  >
                    Back to Detail
                  </button>
                  <button
                    type="submit"
                    disabled={bulkSubmitting || selectedBulkIds.length === 0 || !bulkReplyContent.trim()}
                    className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#C81E2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A91823] disabled:opacity-50"
                  >
                    {bulkSubmitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Send Bulk Reply ({selectedBulkIds.length} questions)</span>
                  </button>
                </div>
              </form>
            </div>
          ) : !selectedQuestion ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-[#687080]">
              Select a question from the list to view full context and submit an instructor reply,
              or check multiple questions for a One-Go Bulk Reply.
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <QuestionStatusBadge
                      status={selectedQuestion.status}
                      routingStatus={selectedQuestion.routing_status}
                      moderationStatus={selectedQuestion.moderation_status}
                      needsInstructorReview={Boolean(selectedQuestion.needs_instructor_review)}
                      showModeration={selectedQuestion.source === 'batch_qa'}
                    />
                    {selectedLesson ? (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#4E5563]">
                        Ch {selectedLesson.no}: {selectedLesson.title}
                      </span>
                    ) : selectedQuestion.lesson_id ? (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#4E5563]">
                        Chapter {selectedQuestion.lesson_id}
                      </span>
                    ) : (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#4E5563]">
                        General Course / Batch
                      </span>
                    )}
                    {selectedQuestion.timestamp_seconds !== null && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#14161A] tabular-nums">
                        <Clock className="h-3 w-3 text-[#C81E2B]" />
                        {formatQaTimestamp(selectedQuestion.timestamp_seconds)}
                      </span>
                    )}
                    {selectedQuestion.video_language && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#4E5563]">
                        {formatLanguageLabel(selectedQuestion.video_language)}
                      </span>
                    )}
                    {(selectedQuestion.edit_count ?? 0) > 0 && (
                      <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                        Edited ({selectedQuestion.edit_count}x)
                      </span>
                    )}
                  </div>

                  <h2 className="text-base font-semibold text-[#14161A]">
                    {selectedQuestion.title || 'Learner Question'}
                  </h2>

                  <p className="text-xs text-[#687080]">
                    Asked by{' '}
                    <strong className="text-[#14161A]">
                      {selectedQuestion.author_name || selectedQuestion.author_user_id}
                    </strong>{' '}
                    · {selectedCourse?.title ?? selectedQuestion.course_id}
                    {selectedBatch
                      ? ` · ${selectedBatch.label} (${selectedBatch.id})`
                      : selectedQuestion.batch_id
                      ? ` · ${selectedQuestion.batch_id}`
                      : ''}
                    {' · '}
                    {formatQaDate(selectedQuestion.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {lessonViewHref && (
                    <a
                      href={lessonViewHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#14161A] hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#C8102E]" />
                      <span>
                        {selectedQuestion.timestamp_seconds !== null
                          ? 'View Video Moment'
                          : 'View Lesson'}
                      </span>
                    </a>
                  )}

                  {selectedQuestion.source === 'batch_qa' &&
                    selectedQuestion.moderation_status === 'pending_review' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleModeration(selectedQuestion.id, 'approved')}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleModeration(selectedQuestion.id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-[#C81E2B] hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                  {selectedQuestion.status !== 'resolved' ? (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(selectedQuestion, 'resolved')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#14161A] hover:bg-slate-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Resolve</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(selectedQuestion, 'open')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4E5563] hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reopen</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-[#F9FAFB] p-3.5">
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#14161A]">
                  {selectedQuestion.content}
                </p>
              </div>

              {/* Conversation */}
              <div className="space-y-2.5">
                <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#687080]">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Conversation ({selectedQuestion.replies.length})</span>
                </h3>

                {selectedQuestion.replies.length === 0 ? (
                  <p className="text-xs text-[#687080]">No replies yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedQuestion.replies.map((r) => {
                      const canEditOwn =
                        r.is_instructor_answer && r.author_user_id === user?.id;
                      const isEditing = editingReplyId === r.id;

                      return (
                        <div
                          key={r.id}
                          className={`rounded-xl border p-3 text-xs ${
                            r.is_instructor_answer
                              ? 'border-sky-200 bg-sky-50/70'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#14161A]">
                              {r.is_instructor_answer && (
                                <GraduationCap className="h-3.5 w-3.5 text-sky-700" />
                              )}
                              <span>{r.author_name || r.author_user_id}</span>
                              {r.is_instructor_answer && (
                                <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-sky-800">
                                  Instructor Answer
                                </span>
                              )}
                              {(r.edit_count ?? 0) > 0 && (
                                <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-[#4E5563]">
                                  Edited
                                </span>
                              )}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-[#687080]">
                                {formatQaDate(r.edited_at || r.created_at)}
                              </span>
                              {canEditOwn && !isEditing && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingReplyId(r.id);
                                    setEditReplyContent(r.content);
                                    setActionError(null);
                                  }}
                                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#4E5563] hover:bg-white hover:text-[#14161A]"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  <span>Edit</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="mt-2 space-y-2">
                              <textarea
                                value={editReplyContent}
                                onChange={(e) => setEditReplyContent(e.target.value)}
                                rows={3}
                                maxLength={4000}
                                className="w-full resize-y rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#14161A] focus:border-[#14161A] focus:outline-none"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingReplyId(null)}
                                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#4E5563]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={editReplySaving || !editReplyContent.trim()}
                                  onClick={() => void handleSaveEditReply(selectedQuestion.id, r.id)}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#14161A] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                                >
                                  {editReplySaving && <Loader2 className="h-3 w-3 animate-spin" />}
                                  <span>Save</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-1.5 whitespace-pre-wrap break-words leading-relaxed text-[#2C313A]">
                              {r.content}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {actionError && (
                <p className="text-xs font-medium text-[#C81E2B]" role="alert">
                  {actionError}
                </p>
              )}
              {actionSuccess && (
                <p className="text-xs font-medium text-emerald-700" role="status">
                  {actionSuccess}
                </p>
              )}

              {/* Individual Reply Composer */}
              <form onSubmit={handleSubmitReply} className="space-y-2.5 border-t border-slate-100 pt-3.5">
                <label
                  htmlFor="tutor-reply-input"
                  className="block text-xs font-semibold text-[#14161A]"
                >
                  Write Official Instructor Reply
                </label>
                <textarea
                  id="tutor-reply-input"
                  value={replyContent}
                  onChange={(e) => {
                    setReplyContent(e.target.value);
                    if (actionError) setActionError(null);
                    if (actionSuccess) setActionSuccess(null);
                  }}
                  rows={3}
                  maxLength={4000}
                  placeholder="Provide a clear, accurate technical explanation…"
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14161A] placeholder:text-[#8E96A4] focus:border-[#14161A] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={replySubmitting || !replyContent.trim()}
                    className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#C81E2B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A91823] disabled:opacity-50"
                  >
                    {replySubmitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Submit Instructor Answer</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
