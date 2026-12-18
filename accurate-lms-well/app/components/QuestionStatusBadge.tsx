'use client';

import type { ModerationStatus, QuestionStatus, RoutingStatus } from '../lib/questions-api';

export function QuestionStatusBadge({
  status,
  routingStatus,
  moderationStatus,
  needsInstructorReview = false,
  showModeration = false,
}: {
  status: QuestionStatus;
  routingStatus?: RoutingStatus;
  moderationStatus?: ModerationStatus;
  needsInstructorReview?: boolean;
  showModeration?: boolean;
}) {
  const statusLabel =
    status === 'resolved'
      ? 'Resolved'
      : status === 'answered'
      ? 'Answered'
      : routingStatus === 'unassigned'
      ? 'Awaiting instructor assignment'
      : needsInstructorReview
      ? 'Awaiting follow-up reply'
      : 'Awaiting instructor reply';

  const statusClasses =
    status === 'resolved'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : status === 'answered'
      ? 'border-sky-200 bg-sky-50 text-sky-800'
      : routingStatus === 'unassigned'
      ? 'border-amber-200 bg-amber-50 text-amber-800'
      : 'border-slate-200 bg-slate-100 text-[#4E5563]';

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${statusClasses}`}
      >
        {statusLabel}
      </span>
      {showModeration && moderationStatus === 'pending_review' && (
        <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
          Pending review
        </span>
      )}
      {showModeration && moderationStatus === 'approved' && (
        <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
          Batch visible
        </span>
      )}
      {showModeration && (moderationStatus === 'flagged' || moderationStatus === 'rejected') && (
        <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-[#C81E2B]">
          {moderationStatus === 'rejected' ? 'Rejected' : 'Flagged'}
        </span>
      )}
    </span>
  );
}
