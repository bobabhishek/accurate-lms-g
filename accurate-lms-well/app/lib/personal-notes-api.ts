import type { VideoLanguage } from './data';

export type PersonalNoteItem = {
  id: string;
  owner_user_id: string;
  course_id: string;
  lesson_id: string;
  content: string;
  timestamp_seconds: number | null;
  video_language: VideoLanguage | null;
  created_at: string;
  updated_at: string;
};

export type PersonalNoteListResponse = {
  items: PersonalNoteItem[];
  total: number;
  limit: number;
  offset: number;
};

export class PersonalNotesApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'PersonalNotesApiError';
    this.status = status;
  }
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as {
      error?: string;
      detail?: string | Array<{ msg?: string }>;
    };
    if (typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
    if (typeof data.detail === 'string' && data.detail.trim()) {
      return data.detail;
    }
    if (Array.isArray(data.detail) && data.detail.length > 0 && data.detail[0]?.msg) {
      return data.detail[0].msg;
    }
  } catch {
    // Ignore non-JSON error responses
  }
  return fallback;
}

export async function fetchLessonPersonalNotes(
  courseId: string,
  lessonId: string,
  signal?: AbortSignal,
): Promise<PersonalNoteListResponse> {
  const res = await fetch(
    `/api/lms/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes`,
    {
      method: 'GET',
      cache: 'no-store',
      signal,
    },
  );
  if (!res.ok) {
    throw new PersonalNotesApiError(
      await parseErrorMessage(res, 'Failed to load your personal notes.'),
      res.status,
    );
  }
  return (await res.json()) as PersonalNoteListResponse;
}

export async function createLessonPersonalNote(
  courseId: string,
  lessonId: string,
  payload: {
    content: string;
    timestamp_seconds?: number | null;
    video_language?: VideoLanguage | null;
  },
): Promise<PersonalNoteItem> {
  const res = await fetch(
    `/api/lms/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new PersonalNotesApiError(
      await parseErrorMessage(res, 'Failed to save personal note.'),
      res.status,
    );
  }
  return (await res.json()) as PersonalNoteItem;
}

export async function updatePersonalNote(
  noteId: string,
  payload: {
    content?: string;
    timestamp_seconds?: number | null;
    video_language?: VideoLanguage | null;
  },
): Promise<PersonalNoteItem> {
  const res = await fetch(`/api/lms/notes/${encodeURIComponent(noteId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new PersonalNotesApiError(
      await parseErrorMessage(res, 'Failed to update personal note.'),
      res.status,
    );
  }
  return (await res.json()) as PersonalNoteItem;
}

export async function deletePersonalNote(noteId: string): Promise<void> {
  const res = await fetch(`/api/lms/notes/${encodeURIComponent(noteId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new PersonalNotesApiError(
      await parseErrorMessage(res, 'Failed to delete personal note.'),
      res.status,
    );
  }
}

