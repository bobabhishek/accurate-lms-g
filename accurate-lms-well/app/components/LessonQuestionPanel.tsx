'use client';

import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  HelpCircle,
  Loader2,
  Lock,
  MessageSquare,
  MessageSquarePlus,
  RefreshCw,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { getCourse, type VideoLanguage } from '../lib/data';
import {
  addLearnerReply,
  createInVideoQuestion,
  editQuestion,
  editReply,
  formatLanguageLabel,
  formatQaDate,
  formatQaTimestamp,
  listInVideoQuestions,
  updateQuestionStatus,
  type QuestionItem,
} from '../lib/questions-api';
import { QuestionStatusBadge } from './QuestionStatusBadge';
import QuestionThread from './QuestionThread';

const MAX_QUESTION_LENGTH = 4000;

type LessonQuestionPanelProps = {
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  activeLanguage: VideoLanguage;
  videoAssetId?: string | null;
  getCurrentPlaybackTime: () => number;
  onSeekToTimestamp?: (seconds: number, language?: VideoLanguage | null) => void;
  variant?: 'panel' | 'tab';
};

export default function LessonQuestionPanel({
  courseId,
  lessonId,
  lessonTitle,
  activeLanguage,
  videoAssetId = null,
  getCurrentPlaybackTime,
  onSeekToTimestamp,
  variant = 'panel',
}: LessonQuestionPanelProps) {
  const { user, role, isHydrated } = useAuth();
  const isLearner = role === 'learner';
  const course = getCourse(courseId);
  const courseLabel = course?.shortTitle ?? course?.title ?? courseId;

  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Unified composer state (timestamp optional, matching F-12 Personal Notes)
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [attachedTimestamp, setAttachedTimestamp] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Edit own question state
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editTimestamp, setEditTimestamp] = useState<number | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    setTitle('');
    setContent('');
    setAttachedTimestamp(null);
    setSubmitError(null);
    setSubmitSuccess(null);
    setQuestions([]);
    setExpandedId(null);
    setEditingQuestionId(null);
  }, [user?.id]);

  useEffect(() => {
    setAttachedTimestamp(null);
    setSubmitError(null);
    setSubmitSuccess(null);
    setEditingQuestionId(null);
  }, [courseId, lessonId]);

  const loadQuestions = useCallback(async () => {
    if (!isHydrated || !isLearner) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await listInVideoQuestions(courseId, lessonId);
      setQuestions(data.items);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load your questions.');
    } finally {
      setLoading(false);
    }
  }, [courseId, isHydrated, isLearner, lessonId]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const handleAttachCurrentTime = () => {
    const secs = Math.max(0, Math.floor(getCurrentPlaybackTime()));
    setAttachedTimestamp(secs);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = content.trim();
    if (!cleaned) {
      setSubmitError('Please enter your question before submitting.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);
    try {
      const created = await createInVideoQuestion(courseId, lessonId, {
        title: title.trim() || null,
        content: cleaned,
        timestamp_seconds: attachedTimestamp,
        video_language: activeLanguage,
        video_asset_id: videoAssetId,
      });
      setQuestions((prev) => [created, ...prev]);
      setTitle('');
      setContent('');
      setAttachedTimestamp(null);
      setExpandedId(created.id);
      setSubmitSuccess(
        created.routing_status === 'unassigned'
          ? 'Question saved. Instructor assignment is currently pending.'
          : 'Question sent privately to your assigned course instructor.',
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit question.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEditingQuestion = (q: QuestionItem) => {
    setEditingQuestionId(q.id);
    setEditTitle(q.title ?? '');
    setEditContent(q.content);
    setEditTimestamp(q.timestamp_seconds);
    setEditError(null);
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
        timestamp_seconds: editTimestamp,
      });
      setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
      setEditingQuestionId(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save question changes.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleFollowUpReply = async (questionId: string, replyContent: string) => {
    const updated = await addLearnerReply(questionId, courseId, replyContent);
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
  };

  const handleEditReply = async (questionId: string, replyId: string, replyContent: string) => {
    const updated = await editReply(questionId, replyId, courseId, replyContent);
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
  };

  const handleMarkResolved = async (questionId: string) => {
    const updated = await updateQuestionStatus(questionId, courseId, 'resolved');
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
  };

  const handleReopen = async (questionId: string) => {
    const updated = await updateQuestionStatus(questionId, courseId, 'open');
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
  };

  if (!isHydrated) {
    return (
      <div className="flex items-center justify-center p-6 text-xs text-[#64748B]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading questions…
      </div>
    );
  }

  if (!isLearner) {
    return (
      <div className="p-4">
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F5F6F8] p-4 text-xs text-[#4E5563]">
          <p className="font-semibold text-[#171717]">Instructor &amp; Admin View</p>
          <p className="mt-1 leading-relaxed">
            In-video questions are submitted by enrolled learners and routed to the assigned course
            instructor&apos;s Q&amp;A Inbox.
          </p>
        </div>
      </div>
    );
  }

  const languageLabel = formatLanguageLabel(activeLanguage);

  return (
    <div className={variant === 'panel' ? 'flex flex-col' : 'space-y-3'}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <HelpCircle className="h-4 w-4 shrink-0 text-[#C8102E]" strokeWidth={1.75} />
            <h3 className="truncate text-sm font-semibold text-[#171717]">Ask Your Instructor</h3>
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#64748B]">
            <Lock className="h-3 w-3 shrink-0" strokeWidth={1.5} />
            <span className="truncate">
              Private to you, assigned instructor &amp; authorized Admin oversight
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadQuestions()}
          disabled={loading}
          aria-label="Refresh my questions"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#64748B] hover:bg-[#F5F6F8] hover:text-[#171717] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="space-y-4 p-3.5">
        {/* Unified Question Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-2.5 rounded-xl border border-[#E5E7EB] bg-[#F5F6F8] p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px]">
            <span className="truncate font-medium text-[#171717]">
              {courseLabel} · Ch {lessonId}: {lessonTitle}
            </span>
            <span className="shrink-0 rounded bg-[#FFF1F3] px-1.5 py-0.5 text-[10px] font-semibold text-[#C8102E]">
              {languageLabel}
            </span>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            placeholder="Topic or short summary (optional)"
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs text-[#171717] placeholder:text-[#94A3B8] focus:border-[#171717] focus:outline-none"
          />

          <textarea
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (submitError) setSubmitError(null);
              if (submitSuccess) setSubmitSuccess(null);
            }}
            rows={3}
            maxLength={MAX_QUESTION_LENGTH}
            placeholder="Ask a question about this lesson or attach the current video moment…"
            className="w-full resize-y rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#171717] placeholder:text-[#94A3B8] focus:border-[#171717] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {attachedTimestamp !== null ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171717] tabular-nums">
                  <Clock className="h-3 w-3 text-[#C8102E]" />
                  <span>{formatQaTimestamp(attachedTimestamp)}</span>
                  <button
                    type="button"
                    onClick={handleAttachCurrentTime}
                    title="Update to current playback position"
                    className="text-[10px] font-semibold text-[#64748B] hover:text-[#171717]"
                  >
                    Update
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttachedTimestamp(null)}
                    aria-label="Remove timestamp"
                    className="text-[#64748B] hover:text-[#C8102E]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleAttachCurrentTime}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-medium text-[#171717] hover:bg-slate-50"
                >
                  <Clock className="h-3.5 w-3.5 text-[#C8102E]" />
                  <span>Attach Timestamp</span>
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#A50D26] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <MessageSquarePlus className="h-3.5 w-3.5" />
              )}
              <span>Submit Question</span>
            </button>
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs text-[#C8102E]"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {submitSuccess && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{submitSuccess}</span>
            </div>
          )}
        </form>

        {/* My Questions History */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
              My Questions ({questions.length})
            </h4>
          </div>

          {loadError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-[#C8102E]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadQuestions()}
                disabled={loading}
                className="shrink-0 rounded-md border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#C8102E] hover:bg-rose-100 disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}

          {loading && questions.length === 0 ? (
            <div className="flex items-center justify-center rounded-xl border border-[#E5E7EB] bg-white p-5 text-xs text-[#64748B]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading your questions…
            </div>
          ) : !loadError && questions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-white p-5 text-center text-xs text-[#64748B]">
              No questions asked on this lesson yet. Use the form above to ask your instructor
              without leaving the video.
            </div>
          ) : questions.length === 0 ? null : (
            <div className="space-y-2.5">
              {questions.map((q) => {
                const isExpanded = expandedId === q.id;
                const isEditing = editingQuestionId === q.id;

                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-[0_1px_2px_rgba(23,23,23,0.03)] transition-colors hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-1.5">
                      <QuestionStatusBadge
                        status={q.status}
                        routingStatus={q.routing_status}
                        needsInstructorReview={Boolean(q.needs_instructor_review)}
                      />
                      <div className="flex items-center gap-1.5">
                        {(q.edit_count ?? 0) > 0 && (
                          <span
                            title={q.edited_at ? `Edited ${formatQaDate(q.edited_at)}` : 'Edited'}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]"
                          >
                            Edited
                          </span>
                        )}
                        <span className="text-[11px] text-[#64748B]">
                          {formatQaDate(q.created_at)}
                        </span>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="mt-2.5 space-y-2 rounded-lg border border-[#E5E7EB] bg-[#F5F6F8] p-2.5">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          maxLength={200}
                          placeholder="Topic (optional)"
                          className="w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#171717] focus:border-[#171717] focus:outline-none"
                        />
                        <textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          rows={3}
                          maxLength={MAX_QUESTION_LENGTH}
                          className="w-full resize-y rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#171717] focus:border-[#171717] focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {editTimestamp !== null ? (
                              <span className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] tabular-nums">
                                <Clock className="h-3 w-3 text-[#C8102E]" />
                                {formatQaTimestamp(editTimestamp)}
                                <button
                                  type="button"
                                  onClick={() => setEditTimestamp(null)}
                                  aria-label="Remove timestamp"
                                  className="text-[#64748B] hover:text-[#171717]"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditTimestamp(Math.max(0, Math.floor(getCurrentPlaybackTime())))
                                }
                                className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] text-[#64748B] hover:text-[#171717]"
                              >
                                <Clock className="h-3 w-3 text-[#C8102E]" />
                                Set current time
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingQuestionId(null)}
                              className="rounded border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#64748B] hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={editSaving || !editContent.trim()}
                              onClick={() => void handleSaveEditQuestion(q.id)}
                              className="inline-flex items-center gap-1 rounded bg-[#171717] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black disabled:opacity-50"
                            >
                              {editSaving && <Loader2 className="h-3 w-3 animate-spin" />}
                              <span>Save</span>
                            </button>
                          </div>
                        </div>
                        {editError && (
                          <p className="text-[11px] font-medium text-[#C8102E]">{editError}</p>
                        )}
                      </div>
                    ) : (
                      <>
                        {q.title && (
                          <p className="mt-2 text-xs font-semibold text-[#171717]">{q.title}</p>
                        )}
                        <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-[#334155]">
                          {q.content}
                        </p>
                      </>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {q.timestamp_seconds !== null ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSeekToTimestamp?.(
                                q.timestamp_seconds!,
                                (q.video_language as VideoLanguage | null) ?? null,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-medium text-[#171717] hover:bg-slate-200/60 tabular-nums"
                          >
                            <Clock className="h-3 w-3 text-[#C8102E]" />
                            <span>{formatQaTimestamp(q.timestamp_seconds)}</span>
                          </button>
                        ) : (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]">
                            General Lesson
                          </span>
                        )}
                        {q.video_language && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]">
                            {formatLanguageLabel(q.video_language)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => startEditingQuestion(q)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#171717]"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : q.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C8102E] hover:text-[#A50D26]"
                        >
                          <MessageSquare className="h-3 w-3" />
                          <span>
                            {isExpanded ? 'Hide' : `Thread (${q.replies.length})`}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-2.5 border-t border-slate-100 pt-2.5">
                        <QuestionThread
                          question={q}
                          canReply={true}
                          replyPlaceholder="Add a follow-up for your instructor…"
                          onSubmitReply={handleFollowUpReply}
                          onEditReply={handleEditReply}
                          canResolve={true}
                          onMarkResolved={handleMarkResolved}
                          canReopen={true}
                          onReopen={handleReopen}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
