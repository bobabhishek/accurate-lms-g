import type { VideoLanguage } from './data';

export type QuestionSource = 'in_video' | 'batch_qa';
export type QuestionVisibility = 'private_instructor' | 'batch_private';
export type QuestionStatus = 'open' | 'answered' | 'resolved';
export type RoutingStatus = 'assigned' | 'assigned_group' | 'unassigned';
export type ModerationStatus =
  | 'unscreened'
  | 'pending_review'
  | 'approved'
  | 'flagged'
  | 'rejected';

export type QuestionReplyItem = {
  id: string;
  question_id: string;
  author_user_id: string;
  author_name: string | null;
  author_role: 'learner' | 'tutor' | 'admin';
  is_instructor_answer: boolean;
  content: string;
  moderation_status: ModerationStatus;
  created_at: string;
  updated_at: string;
  edited_at?: string | null;
  edit_count?: number;
};

export type QuestionRevisionItem = {
  id: string;
  question_id: string;
  reply_id: string | null;
  actor_user_id: string;
  actor_role: string;
  action: string;
  previous_title: string | null;
  previous_content: string | null;
  previous_timestamp_seconds: number | null;
  previous_status: string | null;
  created_at: string;
};

export type QuestionContextFilter = 'timestamp_specific' | 'general_lesson' | 'general_batch';
export type QuestionSortBy = 'newest' | 'oldest' | 'recently_updated' | 'awaiting_response';

export type RecurringQuestionGroup = {
  group_key: string;
  representative_title: string;
  course_id: string;
  lesson_id: string | null;
  question_count: number;
  distinct_learner_count: number;
  batches: string[];
  question_ids: string[];
};

export type TutorBulkReplyItemResult = {
  question_id: string;
  status: 'succeeded' | 'failed';
  reply_id: string | null;
  question_status: QuestionStatus | null;
  error: string | null;
};

export type TutorBulkReplyResponse = {
  total_requested: number;
  succeeded_count: number;
  failed_count: number;
  results: TutorBulkReplyItemResult[];
  updated_questions: QuestionItem[];
};

export type QuestionItem = {
  id: string;
  author_user_id: string;
  author_name: string | null;
  course_id: string;
  lesson_id: string | null;
  video_asset_id: string | null;
  video_language: VideoLanguage | string | null;
  timestamp_seconds: number | null;
  batch_id: string | null;
  title: string | null;
  content: string;
  source: QuestionSource;
  visibility: QuestionVisibility;
  status: QuestionStatus;
  moderation_status: ModerationStatus;
  routing_status: RoutingStatus;
  assigned_instructor_id: string | null;
  created_at: string;
  updated_at: string;
  answered_at: string | null;
  edited_at?: string | null;
  edit_count?: number;
  needs_instructor_review?: boolean;
  last_reply_at?: string | null;
  replies: QuestionReplyItem[];
  revisions?: QuestionRevisionItem[];
};

export type QuestionListResponse = {
  items: QuestionItem[];
  total: number;
  limit: number;
  offset: number;
};

export type TutorInboxStats = {
  total: number;
  open_count: number;
  answered_count: number;
  resolved_count: number;
  in_video_count: number;
  batch_qa_count: number;
  pending_moderation_count: number;
};

export type TutorInboxResponse = {
  items: QuestionItem[];
  total: number;
  limit: number;
  offset: number;
  stats: TutorInboxStats;
  recurring_groups: RecurringQuestionGroup[];
};

export type AdminCourseQuestionSummary = {
  course_id: string;
  total: number;
  open_count: number;
  answered_count: number;
  resolved_count: number;
  unassigned_count: number;
  pending_moderation_count: number;
};

export type AdminQuestionsSummaryResponse = {
  total_questions: number;
  unassigned_questions: number;
  open_questions: number;
  answered_questions: number;
  resolved_questions: number;
  pending_moderation_questions: number;
  by_course: AdminCourseQuestionSummary[];
};

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as {
      detail?: string | Array<{ msg?: string }>;
      error?: string;
    };
    if (typeof data?.detail === 'string' && data.detail.trim()) {
      if (res.status === 404 && data.detail === 'Not Found') {
        return 'Q&A service endpoint not found (404). Please ensure the Python backend is restarted and up to date.';
      }
      return data.detail;
    }
    if (Array.isArray(data?.detail) && data.detail[0]?.msg) return data.detail[0].msg;
    if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  } catch {
    // ignore parse failure
  }
  if (res.status === 401) return 'Your session has expired. Please sign in again.';
  if (res.status === 403) return 'You do not have permission to access these questions.';
  if (res.status === 503) return 'Q&A backend service is currently unavailable. Please retry.';
  return fallback;
}

export async function listInVideoQuestions(
  courseId: string,
  lessonId: string,
): Promise<QuestionListResponse> {
  const res = await fetch(
    `/api/lms/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/questions/?limit=50&offset=0`,
    { method: 'GET', cache: 'no-store' },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to load your questions.'));
  }
  return (await res.json()) as QuestionListResponse;
}

export async function createInVideoQuestion(
  courseId: string,
  lessonId: string,
  payload: {
    title?: string | null;
    content: string;
    timestamp_seconds?: number | null;
    video_language?: VideoLanguage | null;
    video_asset_id?: string | null;
  },
): Promise<QuestionItem> {
  const res = await fetch(
    `/api/lms/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/questions/`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to submit your question.'));
  }
  return (await res.json()) as QuestionItem;
}

export async function listBatchQuestions(
  courseId: string,
  batchId: string,
  params?: { status?: QuestionStatus | ''; search?: string; limit?: number; offset?: number },
): Promise<QuestionListResponse> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  qs.set('limit', String(params?.limit ?? 30));
  qs.set('offset', String(params?.offset ?? 0));

  const res = await fetch(
    `/api/lms/courses/${encodeURIComponent(courseId)}/batches/${encodeURIComponent(batchId)}/questions/?${qs.toString()}`,
    { method: 'GET', cache: 'no-store' },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to load Batch Q&A discussions.'));
  }
  return (await res.json()) as QuestionListResponse;
}

export async function createBatchQuestion(
  courseId: string,
  batchId: string,
  payload: { title?: string | null; content: string; lesson_id?: string | null },
): Promise<QuestionItem> {
  const res = await fetch(
    `/api/lms/courses/${encodeURIComponent(courseId)}/batches/${encodeURIComponent(batchId)}/questions/`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to post your batch question.'));
  }
  return (await res.json()) as QuestionItem;
}

export async function addLearnerReply(
  questionId: string,
  courseId: string,
  content: string,
): Promise<QuestionItem> {
  const res = await fetch(`/api/lms/questions/${encodeURIComponent(questionId)}/replies/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ courseId, content }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to post follow-up reply.'));
  }
  return (await res.json()) as QuestionItem;
}

export async function updateQuestionStatus(
  questionId: string,
  courseId: string,
  status: QuestionStatus,
): Promise<QuestionItem> {
  const res = await fetch(`/api/lms/questions/${encodeURIComponent(questionId)}/status/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ courseId, status }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to update question status.'));
  }
  return (await res.json()) as QuestionItem;
}

export async function updateQuestionModeration(
  questionId: string,
  moderationStatus: 'approved' | 'flagged' | 'rejected' | 'pending_review',
): Promise<QuestionItem> {
  const res = await fetch(`/api/lms/questions/${encodeURIComponent(questionId)}/moderation/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ moderation_status: moderationStatus }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to update moderation status.'));
  }
  return (await res.json()) as QuestionItem;
}

export async function editQuestion(
  questionId: string,
  courseId: string,
  payload: { title?: string | null; content?: string; timestamp_seconds?: number | null },
): Promise<QuestionItem> {
  const res = await fetch(`/api/lms/questions/${encodeURIComponent(questionId)}/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ courseId, ...payload }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to update question.'));
  }
  return (await res.json()) as QuestionItem;
}

export async function editReply(
  questionId: string,
  replyId: string,
  courseId: string,
  content: string,
): Promise<QuestionItem> {
  const res = await fetch(
    `/api/lms/questions/${encodeURIComponent(questionId)}/replies/${encodeURIComponent(replyId)}/`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ courseId, content }),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to update reply.'));
  }
  return (await res.json()) as QuestionItem;
}

export async function listTutorInbox(params?: {
  course_id?: string;
  batch_id?: string;
  source?: QuestionSource | '';
  context?: QuestionContextFilter | '';
  lesson_id?: string;
  video_language?: VideoLanguage | '';
  status?: QuestionStatus | '';
  moderation_status?: ModerationStatus | '';
  routing_status?: RoutingStatus | '';
  date_from?: string;
  date_to?: string;
  search?: string;
  sort_by?: QuestionSortBy;
  limit?: number;
  offset?: number;
  signal?: AbortSignal;
}): Promise<TutorInboxResponse> {
  const qs = new URLSearchParams();
  if (params?.course_id) qs.set('course_id', params.course_id);
  if (params?.batch_id) qs.set('batch_id', params.batch_id);
  if (params?.source) qs.set('source', params.source);
  if (params?.context) qs.set('context', params.context);
  if (params?.lesson_id) qs.set('lesson_id', params.lesson_id);
  if (params?.video_language) qs.set('video_language', params.video_language);
  if (params?.status) qs.set('status', params.status);
  if (params?.moderation_status) qs.set('moderation_status', params.moderation_status);
  if (params?.routing_status) qs.set('routing_status', params.routing_status);
  if (params?.date_from) qs.set('date_from', params.date_from);
  if (params?.date_to) qs.set('date_to', params.date_to);
  if (params?.search) qs.set('search', params.search);
  if (params?.sort_by) qs.set('sort_by', params.sort_by);
  qs.set('limit', String(params?.limit ?? 30));
  qs.set('offset', String(params?.offset ?? 0));

  const res = await fetch(`/api/lms/tutor/questions/?${qs.toString()}`, {
    method: 'GET',
    cache: 'no-store',
    signal: params?.signal,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to load Tutor Q&A Inbox.'));
  }
  return (await res.json()) as TutorInboxResponse;
}

export async function bulkReplyTutorQuestions(
  questionIds: string[],
  content: string,
): Promise<TutorBulkReplyResponse> {
  const res = await fetch('/api/lms/tutor/questions/bulk-replies/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ question_ids: questionIds, content }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to submit bulk reply.'));
  }
  return (await res.json()) as TutorBulkReplyResponse;
}

export async function addTutorReply(
  questionId: string,
  content: string,
): Promise<QuestionItem> {
  const res = await fetch(
    `/api/lms/tutor/questions/${encodeURIComponent(questionId)}/replies/`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ content }),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to submit instructor reply.'));
  }
  return (await res.json()) as QuestionItem;
}

export async function getAdminQuestionsSummary(): Promise<AdminQuestionsSummaryResponse> {
  const res = await fetch('/api/lms/admin/questions/summary/', {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to load Q&A summary.'));
  }
  return (await res.json()) as AdminQuestionsSummaryResponse;
}

export async function listAdminUnassignedQuestions(): Promise<QuestionListResponse> {
  const res = await fetch('/api/lms/admin/questions/unassigned/?limit=50&offset=0', {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to load unassigned questions.'));
  }
  return (await res.json()) as QuestionListResponse;
}

export async function listAdminQuestions(params?: {
  course_id?: string;
  batch_id?: string;
  source?: QuestionSource | '';
  context?: QuestionContextFilter | '';
  lesson_id?: string;
  video_language?: VideoLanguage | '';
  status?: QuestionStatus | '';
  moderation_status?: ModerationStatus | '';
  routing_status?: RoutingStatus | '';
  author?: string;
  instructor_id?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  sort_by?: QuestionSortBy;
  limit?: number;
  offset?: number;
  signal?: AbortSignal;
}): Promise<QuestionListResponse> {
  const qs = new URLSearchParams();
  if (params?.course_id) qs.set('course_id', params.course_id);
  if (params?.batch_id) qs.set('batch_id', params.batch_id);
  if (params?.source) qs.set('source', params.source);
  if (params?.context) qs.set('context', params.context);
  if (params?.lesson_id) qs.set('lesson_id', params.lesson_id);
  if (params?.video_language) qs.set('video_language', params.video_language);
  if (params?.status) qs.set('status', params.status);
  if (params?.moderation_status) qs.set('moderation_status', params.moderation_status);
  if (params?.routing_status) qs.set('routing_status', params.routing_status);
  if (params?.author) qs.set('author', params.author);
  if (params?.instructor_id) qs.set('instructor_id', params.instructor_id);
  if (params?.date_from) qs.set('date_from', params.date_from);
  if (params?.date_to) qs.set('date_to', params.date_to);
  if (params?.search) qs.set('search', params.search);
  if (params?.sort_by) qs.set('sort_by', params.sort_by);
  qs.set('limit', String(params?.limit ?? 20));
  qs.set('offset', String(params?.offset ?? 0));

  const res = await fetch(`/api/lms/admin/questions/?${qs.toString()}`, {
    method: 'GET',
    cache: 'no-store',
    signal: params?.signal,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to load Admin Q&A oversight list.'));
  }
  return (await res.json()) as QuestionListResponse;
}

export async function getAdminQuestionDetail(questionId: string): Promise<QuestionItem> {
  const res = await fetch(`/api/lms/admin/questions/${encodeURIComponent(questionId)}/`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to load question details.'));
  }
  return (await res.json()) as QuestionItem;
}

export function formatLanguageLabel(lang: string | null | undefined): string {
  if (lang === 'en') return 'English';
  if (lang === 'kn') return 'Kannada';
  if (lang === 'mr') return 'Marathi';
  return lang || '—';
}

export function formatQaTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatQaDate(iso: string): string {
  try {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
