'use client';

import { CheckCircle2, Edit3, GraduationCap, Loader2, RotateCcw, Send } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../lib/auth-context';
import {
  formatQaDate,
  type QuestionItem,
} from '../lib/questions-api';

type QuestionThreadProps = {
  question: QuestionItem;
  canReply?: boolean;
  replyPlaceholder?: string;
  onSubmitReply?: (questionId: string, content: string) => Promise<void>;
  onEditReply?: (questionId: string, replyId: string, content: string) => Promise<void>;
  canResolve?: boolean;
  onMarkResolved?: (questionId: string) => Promise<void>;
  canReopen?: boolean;
  onReopen?: (questionId: string) => Promise<void>;
};

export default function QuestionThread({
  question,
  canReply = false,
  replyPlaceholder = 'Write a follow-up reply…',
  onSubmitReply,
  onEditReply,
  canResolve = false,
  onMarkResolved,
  canReopen = false,
  onReopen,
}: QuestionThreadProps) {
  const { user, role } = useAuth();
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editReplyText, setEditReplyText] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitReply) return;
    const cleaned = replyText.trim();
    if (!cleaned) {
      setError('Please enter a reply before submitting.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmitReply(question.id, cleaned);
      setReplyText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reply.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEditReply = async (replyId: string) => {
    if (!onEditReply) return;
    const cleaned = editReplyText.trim();
    if (!cleaned) {
      setError('Reply content cannot be empty.');
      return;
    }
    setEditSaving(true);
    setError(null);
    try {
      await onEditReply(question.id, replyId, cleaned);
      setEditingReplyId(null);
      setEditReplyText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update reply.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleResolve = async () => {
    if (!onMarkResolved) return;
    setStatusBusy(true);
    setError(null);
    try {
      await onMarkResolved(question.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setStatusBusy(false);
    }
  };

  const handleReopen = async () => {
    if (!onReopen) return;
    setStatusBusy(true);
    setError(null);
    try {
      await onReopen(question.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reopen question.');
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <div className="space-y-2.5">
      {question.replies.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-[#F9FAFB] px-3 py-2 text-xs text-[#687080]">
          {question.routing_status === 'unassigned'
            ? 'No instructor is currently assigned to this course. Your question is saved and flagged for Admin assignment.'
            : 'No instructor reply yet. Your question has been routed to the assigned course instructor.'}
        </p>
      ) : (
        <div className="space-y-2">
          {question.replies.map((reply) => {
            const isInstructor = reply.is_instructor_answer;
            const canEditThisReply =
              Boolean(onEditReply) &&
              Boolean(user?.id) &&
              reply.author_user_id === user?.id &&
              ((role === 'learner' && !isInstructor) || (role === 'tutor' && isInstructor));
            const isEditing = editingReplyId === reply.id;

            return (
              <div
                key={reply.id}
                className={`rounded-lg border px-3 py-2 text-xs ${
                  isInstructor
                    ? 'border-sky-200 bg-sky-50/70 text-[#14161A]'
                    : 'border-slate-200/90 bg-[#F9FAFB] text-[#14161A]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#14161A]">
                    {isInstructor && (
                      <GraduationCap className="h-3.5 w-3.5 text-sky-700" strokeWidth={1.75} />
                    )}
                    <span>{reply.author_name || (isInstructor ? 'Course Instructor' : 'Learner')}</span>
                    {isInstructor && (
                      <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-800">
                        Instructor Answer
                      </span>
                    )}
                    {(reply.edit_count ?? 0) > 0 && (
                      <span
                        title={reply.edited_at ? `Edited ${formatQaDate(reply.edited_at)}` : 'Edited'}
                        className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-[#4E5563]"
                      >
                        Edited
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#687080]">
                      {formatQaDate(reply.edited_at || reply.created_at)}
                    </span>
                    {canEditThisReply && !isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReplyId(reply.id);
                          setEditReplyText(reply.content);
                          setError(null);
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
                      value={editReplyText}
                      onChange={(e) => setEditReplyText(e.target.value)}
                      rows={2}
                      maxLength={4000}
                      className="w-full resize-y rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#14161A] focus:border-[#14161A] focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReplyId(null);
                          setEditReplyText('');
                        }}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#4E5563] hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={editSaving || !editReplyText.trim()}
                        onClick={() => void handleSaveEditReply(reply.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#14161A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#232730] disabled:opacity-50"
                      >
                        {editSaving && <Loader2 className="h-3 w-3 animate-spin" />}
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-[#2C313A]">
                    {reply.content}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <p className="text-xs font-medium text-[#C81E2B]" role="alert">
          {error}
        </p>
      )}

      {(canReply ||
        (canResolve && question.status === 'answered') ||
        (canReopen && question.status === 'resolved')) && (
        <div className="space-y-2 pt-1">
          {canReply && (
            <form onSubmit={handleReply} className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <textarea
                value={replyText}
                onChange={(e) => {
                  setReplyText(e.target.value);
                  if (error) setError(null);
                }}
                rows={2}
                maxLength={4000}
                placeholder={replyPlaceholder}
                className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#14161A] placeholder:text-[#8E96A4] focus:border-[#14161A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !replyText.trim()}
                className="inline-flex min-h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#232730] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Send</span>
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {canResolve && question.status === 'answered' && onMarkResolved && (
              <button
                type="button"
                onClick={handleResolve}
                disabled={statusBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              >
                {statusBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" />
                )}
                <span>Mark as resolved</span>
              </button>
            )}
            {canReopen && question.status === 'resolved' && onReopen && (
              <button
                type="button"
                onClick={handleReopen}
                disabled={statusBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#4E5563] hover:bg-slate-50 disabled:opacity-50"
              >
                {statusBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RotateCcw className="h-3 w-3" />
                )}
                <span>Reopen question</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
