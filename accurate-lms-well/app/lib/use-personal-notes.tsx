'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './auth-context';
import type { VideoLanguage } from './data';
import {
  createLessonPersonalNote,
  deletePersonalNote,
  fetchLessonPersonalNotes,
  type PersonalNoteItem,
  updatePersonalNote,
} from './personal-notes-api';

type PersonalNotesContextValue = {
  courseId: string;
  lessonId: string;
  isLearner: boolean;
  isHydrated: boolean;
  notes: PersonalNoteItem[];
  loading: boolean;
  loadError: string | null;
  draft: string;
  setDraft: (value: string) => void;
  attachedTimestamp: number | null;
  setAttachedTimestamp: (value: number | null) => void;
  reload: () => Promise<void>;
  createNote: (payload: {
    content: string;
    timestamp_seconds?: number | null;
    video_language?: VideoLanguage | null;
  }) => Promise<PersonalNoteItem>;
  updateNote: (
    noteId: string,
    payload: {
      content?: string;
      timestamp_seconds?: number | null;
      video_language?: VideoLanguage | null;
    },
  ) => Promise<PersonalNoteItem>;
  deleteNote: (noteId: string) => Promise<void>;
};

const PersonalNotesContext = createContext<PersonalNotesContextValue | null>(null);

export function PersonalNotesProvider({
  courseId,
  lessonId,
  children,
}: {
  courseId: string;
  lessonId: string;
  children: React.ReactNode;
}) {
  const { user, role, isHydrated } = useAuth();
  const isLearner = role === 'learner' && Boolean(user?.id);

  const [notes, setNotes] = useState<PersonalNoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [attachedTimestamp, setAttachedTimestamp] = useState<number | null>(null);

  const requestSeqRef = useRef(0);
  const activeAbortRef = useRef<AbortController | null>(null);

  const loadNotes = useCallback(
    async (externalSignal?: AbortSignal) => {
      if (!isHydrated) return;
      if (!isLearner || !user?.id) {
        setNotes([]);
        setLoading(false);
        setLoadError(null);
        return;
      }

      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;

      if (externalSignal) {
        externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
      }

      const seq = ++requestSeqRef.current;
      setLoading(true);
      setLoadError(null);

      try {
        const res = await fetchLessonPersonalNotes(courseId, lessonId, controller.signal);
        if (seq !== requestSeqRef.current) return;
        setNotes(res.items);
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        const msg =
          err instanceof Error ? err.message : 'Unable to load personal notes.';
        setLoadError(msg);
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [courseId, lessonId, isHydrated, isLearner, user?.id],
  );

  // Immediately clear state and cancel stale requests on lesson change or user/role change
  useEffect(() => {
    setNotes([]);
    setDraft('');
    setAttachedTimestamp(null);
    setLoadError(null);

    const controller = new AbortController();
    void loadNotes(controller.signal);
    return () => {
      controller.abort();
    };
  }, [courseId, lessonId, user?.id, role, loadNotes]);

  const createNote = useCallback(
    async (payload: {
      content: string;
      timestamp_seconds?: number | null;
      video_language?: VideoLanguage | null;
    }) => {
      const created = await createLessonPersonalNote(courseId, lessonId, payload);
      setNotes((prev) => [created, ...prev]);
      return created;
    },
    [courseId, lessonId],
  );

  const updateNote = useCallback(
    async (
      noteId: string,
      payload: {
        content?: string;
        timestamp_seconds?: number | null;
        video_language?: VideoLanguage | null;
      },
    ) => {
      const updated = await updatePersonalNote(noteId, payload);
      setNotes((prev) => prev.map((n) => (n.id === noteId ? updated : n)));
      return updated;
    },
    [],
  );

  const deleteNote = useCallback(async (noteId: string) => {
    await deletePersonalNote(noteId);
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  }, []);

  const value = useMemo<PersonalNotesContextValue>(
    () => ({
      courseId,
      lessonId,
      isLearner,
      isHydrated,
      notes,
      loading,
      loadError,
      draft,
      setDraft,
      attachedTimestamp,
      setAttachedTimestamp,
      reload: () => loadNotes(),
      createNote,
      updateNote,
      deleteNote,
    }),
    [
      courseId,
      lessonId,
      isLearner,
      isHydrated,
      notes,
      loading,
      loadError,
      draft,
      attachedTimestamp,
      loadNotes,
      createNote,
      updateNote,
      deleteNote,
    ],
  );

  return (
    <PersonalNotesContext.Provider value={value}>
      {children}
    </PersonalNotesContext.Provider>
  );
}

export function usePersonalNotes(): PersonalNotesContextValue {
  const ctx = useContext(PersonalNotesContext);
  if (!ctx) {
    throw new Error('usePersonalNotes must be used within a PersonalNotesProvider.');
  }
  return ctx;
}
