'use client';

import {
  AlertCircle,
  Award,
  CheckCircle2,
  Edit3,
  Loader2,
  Lock,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Shield,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { getCourse, trainingBatches } from '../lib/data';
import { useLmsStore } from '../lib/lms-store';
import {
  addLearnerReply,
  createBatchQuestion,
  editQuestion,
  editReply,
  formatQaDate,
  listBatchQuestions,
  updateQuestionStatus,
  type QuestionItem,
  type QuestionStatus,
} from '../lib/questions-api';
import LmsShell from './LmsShell';
import { QuestionStatusBadge } from './QuestionStatusBadge';
import QuestionThread from './QuestionThread';
import SmartBackLink from './SmartBackLink';

export default function BatchQAPage({ courseId }: { courseId: string }) {
  const course = getCourse(courseId);
  const { user, role, isHydrated } = useAuth();
  const { students, tutors } = useLmsStore();

  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<QuestionStatus | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const ownStudent = useMemo(() => {
    if (role !== 'learner' || !user) return null;
    return (
      students.find(
        (s) =>
          s.id === user.studentId ||
          s.id === user.id ||
          s.email.toLowerCase() === user.email.toLowerCase(),
      ) ?? null
    );
  }, [role, students, user]);

  const tutorAssignedToCourse = useMemo(() => {
    if (role !== 'tutor' || !user) return false;
    const profile = tutors.find((t) => t.id === user.id);
    const assigned = profile?.assignedCourseIds ?? user.assignedCourseIds ?? [];
    return assigned.includes(courseId);
  }, [courseId, role, tutors, user]);

  const availableBatches = useMemo(() => {
    if (role === 'admin' || (role === 'tutor' && tutorAssignedToCourse)) {
      return trainingBatches;
    }
    if (role === 'learner' && ownStudent && ownStudent.enrolledCourses.includes(courseId)) {
      return trainingBatches.filter((b) => b.id === ownStudent.batchId);
    }
    return [];
  }, [courseId, ownStudent, role, tutorAssignedToCourse]);

  useEffect(() => {
    if (availableBatches.length > 0 && !availableBatches.some((b) => b.id === selectedBatchId)) {
      setSelectedBatchId(availableBatches[0].id);
    } else if (availableBatches.length === 0) {
      setSelectedBatchId('');
    }
  }, [availableBatches, selectedBatchId]);

  const activeBatch = useMemo(
    () => trainingBatches.find((b) => b.id === selectedBatchId) ?? null,
    [selectedBatchId],
  );

  const loadQuestions = useCallback(async () => {
    if (!isHydrated || !selectedBatchId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listBatchQuestions(courseId, selectedBatchId, {
        status: statusFilter,
        search: searchQuery.trim() || undefined,
      });
      setQuestions(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Batch Q&A.');
      setQuestions([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [courseId, isHydrated, searchQuery, selectedBatchId, statusFilter]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  // Clear drafts on user switch
  useEffect(() => {
    setTitle('');
    setContent('');
    setLessonId('');
    setSubmitError(null);
    setSubmitSuccess(null);
  }, [user?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchId) return;
    const cleaned = content.trim();
    if (!cleaned) {
      setSubmitError('Please enter your question before posting.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);
    try {
      const created = await createBatchQuestion(courseId, selectedBatchId, {
        title: title.trim() || null,
        content: cleaned,
        lesson_id: lessonId || null,
      });
      setQuestions((prev) => [created, ...prev]);
      setTotal((prev) => prev + 1);
      setTitle('');
      setContent('');
      setLessonId('');
      setComposerOpen(false);
      setSubmitSuccess(
        'Your question has been submitted to the assigned instructor and is pending review before appearing to batch peers.',
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to post batch question.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLearnerReply = async (questionId: string, replyContent: string) => {
    const updated = await addLearnerReply(questionId, courseId, replyContent);
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
  };

  const handleEditReply = async (questionId: string, replyId: string, replyContent: string) => {
    const updated = await editReply(questionId, replyId, courseId, replyContent);
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
  };

  const handleSaveEditQuestion = async (questionId: string) => {
    const cleaned = editContent.trim();
    if (!cleaned) {
      setEditError('Question content cannot be empty.');
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      const updated = await editQuestion(questionId, courseId, {
        title: editTitle.trim() || null,
        content: cleaned,
      });
      setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
      setEditingQuestionId(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save question changes.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleMarkResolved = async (questionId: string) => {
    const updated = await updateQuestionStatus(questionId, courseId, 'resolved');
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
  };

  const handleReopen = async (questionId: string) => {
    const updated = await updateQuestionStatus(questionId, courseId, 'open');
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
  };

  return (
    <LmsShell>
      <div className="mx-auto max-w-[1160px] px-4 py-6 sm:px-8 sm:py-8 space-y-6">
        <SmartBackLink
          fallbackHref={`/courses/${courseId}`}
          fallbackLabel={`Back to ${course?.shortTitle ?? 'Course'}`}
        />

        {/* Header */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(20,22,26,0.04)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-[#F5F6F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#14161A]">
                  <Lock className="h-3 w-3 text-[#C81E2B]" />
                  Private Batch Q&amp;A
                </span>
                {activeBatch && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-800">
                    <Users className="h-3 w-3" />
                    {activeBatch.label} ({activeBatch.id})
                  </span>
                )}
                {ownStudent?.status === 'completed' && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                    <Award className="h-3 w-3" />
                    Course Completed · Continuing Batch Access
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#14161A]">
                {course?.title ?? courseId} — Batch Q&amp;A
              </h1>
              <p className="text-xs sm:text-sm text-[#4E5563]">
                Private course discussion scoped strictly to your enrolled training batch and
                assigned instructor. Not visible to public Community or other batches.
              </p>
            </div>

            {role === 'learner' && activeBatch && !error && (
              <button
                type="button"
                onClick={() => setComposerOpen((prev) => !prev)}
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#C81E2B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A91823]"
              >
                <MessageSquarePlus className="h-4 w-4" />
                <span>{composerOpen ? 'Close Composer' : 'Ask a Question'}</span>
              </button>
            )}
          </div>

          {availableBatches.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
              <span className="text-xs font-medium text-[#4E5563]">Viewing batch:</span>
              {availableBatches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBatchId(b.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedBatchId === b.id
                      ? 'border-[#14161A] bg-[#14161A] text-white'
                      : 'border-slate-200 bg-white text-[#4E5563] hover:bg-slate-50'
                  }`}
                >
                  {b.label} ({b.id})
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Not authenticated or ineligible */}
        {isHydrated && !user && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <Shield className="mx-auto h-8 w-8 text-[#687080]" />
            <h2 className="mt-3 text-base font-semibold text-[#14161A]">Sign in required</h2>
            <p className="mt-1 text-xs text-[#687080]">
              Please sign in with your cohort learner or assigned instructor account to access
              private Batch Q&amp;A.
            </p>
            <Link
              href="/login"
              className="mt-4 inline-flex items-center rounded-lg bg-[#14161A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#232730]"
            >
              Go to Sign In
            </Link>
          </div>
        )}

        {isHydrated && user && availableBatches.length === 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <h2 className="text-sm font-semibold text-[#14161A]">
                  Private Batch Q&amp;A Access Restricted
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#4E5563]">
                  Private Batch Q&amp;A is reserved for eligible learners enrolled in an active or
                  completed training batch (or instructors assigned to this course). Free or
                  unbatched accounts can still ask private in-video questions directly from any
                  lesson.
                </p>
              </div>
            </div>
          </div>
        )}

        {submitSuccess && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitSuccess}</span>
          </div>
        )}

        {/* Question Composer */}
        {composerOpen && role === 'learner' && activeBatch && (
          <form
            onSubmit={handleCreate}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
          >
            <h2 className="text-sm font-semibold text-[#14161A]">
              Post a Doubt to {activeBatch.label}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                placeholder="Question title (optional)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#14161A] placeholder:text-[#8E96A4] focus:border-[#14161A] focus:outline-none"
              />
              <select
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#14161A] focus:border-[#14161A] focus:outline-none"
              >
                <option value="">General course question</option>
                {(course?.lessons ?? []).map((l) => (
                  <option key={l.no} value={l.no}>
                    Chapter {l.no}: {l.title}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (submitError) setSubmitError(null);
              }}
              rows={4}
              maxLength={4000}
              placeholder="Describe your question clearly for your instructor and batch…"
              className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#14161A] placeholder:text-[#8E96A4] focus:border-[#14161A] focus:outline-none"
            />
            {submitError && (
              <p className="text-xs font-medium text-[#C81E2B]" role="alert">
                {submitError}
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-[#4E5563] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !content.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A91823] disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Submit Batch Question</span>
              </button>
            </div>
          </form>
        )}

        {/* Filters + List */}
        {activeBatch && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#687080]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search batch discussions…"
                  className="w-full rounded-lg border border-slate-200 bg-[#F9FAFB] py-2 pl-8 pr-3 text-xs text-[#14161A] placeholder:text-[#8E96A4] focus:border-[#14161A] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['', 'open', 'answered', 'resolved'] as const).map((st) => (
                  <button
                    key={st || 'all'}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      statusFilter === st
                        ? 'border-[#14161A] bg-[#14161A] text-white'
                        : 'border-slate-200 bg-white text-[#4E5563] hover:bg-slate-50'
                    }`}
                  >
                    {st === '' ? 'All' : st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void loadQuestions()}
                  disabled={loading}
                  aria-label="Refresh batch Q&A"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#4E5563] hover:bg-slate-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-[#C81E2B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {loading && questions.length === 0 ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-xs text-[#687080]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading Batch Q&amp;A…
              </div>
            ) : !error && questions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-[#14161A]">
                  No batch discussions match your filter
                </p>
                <p className="mt-1 text-xs text-[#687080]">
                  {total === 0
                    ? 'Be the first in your batch to ask a course question.'
                    : 'Try clearing your search or status filter.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {questions.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(20,22,26,0.03)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <QuestionStatusBadge
                          status={q.status}
                          routingStatus={q.routing_status}
                          moderationStatus={q.moderation_status}
                          needsInstructorReview={Boolean(q.needs_instructor_review)}
                          showModeration={true}
                        />
                        {q.lesson_id && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#4E5563]">
                            Chapter {q.lesson_id}
                          </span>
                        )}
                        {(q.edit_count ?? 0) > 0 && (
                          <span
                            title={q.edited_at ? `Edited ${formatQaDate(q.edited_at)}` : 'Edited'}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-[#4E5563]"
                          >
                            Edited
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#687080]">
                          {q.author_name || 'Batch Learner'} · {formatQaDate(q.created_at)}
                        </span>
                        {role === 'learner' && q.author_user_id === user?.id && editingQuestionId !== q.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuestionId(q.id);
                              setEditTitle(q.title ?? '');
                              setEditContent(q.content);
                              setEditError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#4E5563] hover:bg-slate-100 hover:text-[#14161A]"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {editingQuestionId === q.id ? (
                      <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-[#F9FAFB] p-3">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          maxLength={200}
                          placeholder="Question title (optional)"
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#14161A] focus:border-[#14161A] focus:outline-none"
                        />
                        <textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          rows={3}
                          maxLength={4000}
                          className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#14161A] focus:border-[#14161A] focus:outline-none"
                        />
                        {editError && <p className="text-xs text-[#C81E2B]">{editError}</p>}
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingQuestionId(null)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#4E5563]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={editSaving || !editContent.trim()}
                            onClick={() => void handleSaveEditQuestion(q.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#14161A] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            {editSaving && <Loader2 className="h-3 w-3 animate-spin" />}
                            <span>Save Changes</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {q.title && (
                          <h3 className="mt-2.5 text-sm font-semibold text-[#14161A]">{q.title}</h3>
                        )}
                        <p className="mt-1.5 whitespace-pre-wrap break-words text-xs sm:text-sm leading-relaxed text-[#2C313A]">
                          {q.content}
                        </p>
                      </>
                    )}

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <QuestionThread
                        question={q}
                        canReply={role === 'learner'}
                        replyPlaceholder="Contribute a follow-up to this batch discussion…"
                        onSubmitReply={handleLearnerReply}
                        onEditReply={handleEditReply}
                        canResolve={role === 'learner' && q.author_user_id === user?.id}
                        onMarkResolved={handleMarkResolved}
                        canReopen={role === 'learner' && q.author_user_id === user?.id}
                        onReopen={handleReopen}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </LmsShell>
  );
}
