'use client';

import {
  AlertCircle,
  Check,
  Clock,
  Edit3,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { VideoLanguage } from '../lib/data';
import type { PersonalNoteItem } from '../lib/personal-notes-api';
import { usePersonalNotes } from '../lib/use-personal-notes';

const MAX_NOTE_LENGTH = 4000;

function formatTimestamp(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatNoteDate(iso: string): string {
  try {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

type LessonPersonalNotesProps = {
  lessonTitle: string;
  activeLanguage: VideoLanguage;
  getCurrentPlaybackTime: () => number;
  onSeekToTimestamp?: (seconds: number, language?: VideoLanguage | null) => void;
  variant?: 'tab' | 'panel';
  seekNotice?: string | null;
};

export default function LessonPersonalNotes({
  lessonTitle,
  activeLanguage,
  getCurrentPlaybackTime,
  onSeekToTimestamp,
  variant = 'tab',
  seekNotice = null,
}: LessonPersonalNotesProps) {
  const {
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
    reload,
    createNote,
    updateNote,
    deleteNote,
  } = usePersonalNotes();

  const [saving, setSaving] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [composerSuccess, setComposerSuccess] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editTimestamp, setEditTimestamp] = useState<number | null>(null);
  const [editVideoLanguage, setEditVideoLanguage] = useState<VideoLanguage | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const isPanel = variant === 'panel';

  const handleAttachTimestamp = () => {
    const currentSec = Math.max(0, Math.floor(getCurrentPlaybackTime()));
    setAttachedTimestamp(currentSec);
    setComposerError(null);
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !isLearner) return;

    const trimmed = draft.trim();
    if (!trimmed) {
      setComposerError('Please enter a note before saving.');
      return;
    }
    if (trimmed.length > MAX_NOTE_LENGTH) {
      setComposerError(`Note cannot exceed ${MAX_NOTE_LENGTH} characters.`);
      return;
    }

    setSaving(true);
    setComposerError(null);
    setComposerSuccess(null);
    setActionSuccess(null);

    try {
      await createNote({
        content: trimmed,
        timestamp_seconds: attachedTimestamp,
        video_language: attachedTimestamp !== null ? activeLanguage : null,
      });
      setDraft('');
      setAttachedTimestamp(null);
      setComposerSuccess('Note saved to your private study notebook.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save your personal note.';
      setComposerError(msg);
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (note: PersonalNoteItem) => {
    setEditingId(note.id);
    setEditContent(note.content);
    setEditTimestamp(note.timestamp_seconds);
    setEditVideoLanguage(note.video_language ?? null);
    setEditError(null);
    setConfirmDeleteId(null);
    setActionError(null);
    setActionSuccess(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditContent('');
    setEditTimestamp(null);
    setEditVideoLanguage(null);
    setEditError(null);
  };

  const handleUseCurrentTimestampForEdit = () => {
    const currentSec = Math.max(0, Math.floor(getCurrentPlaybackTime()));
    setEditTimestamp(currentSec);
    setEditVideoLanguage(activeLanguage);
    setEditError(null);
  };

  const handleRemoveTimestampForEdit = () => {
    setEditTimestamp(null);
    setEditVideoLanguage(null);
    setEditError(null);
  };

  const handleSaveEdit = async (noteId: string) => {
    if (editSaving) return;
    const trimmed = editContent.trim();
    if (!trimmed) {
      setEditError('Note content cannot be empty.');
      return;
    }
    if (trimmed.length > MAX_NOTE_LENGTH) {
      setEditError(`Note cannot exceed ${MAX_NOTE_LENGTH} characters.`);
      return;
    }

    setEditSaving(true);
    setEditError(null);

    try {
      await updateNote(noteId, {
        content: trimmed,
        timestamp_seconds: editTimestamp,
        video_language: editTimestamp !== null ? (editVideoLanguage ?? activeLanguage) : null,
      });
      setEditingId(null);
      setEditContent('');
      setEditTimestamp(null);
      setEditVideoLanguage(null);
      setActionSuccess('Note updated.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to update note. Original note preserved.';
      setEditError(msg);
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (deletingId) return;
    setDeletingId(noteId);
    setActionError(null);
    setActionSuccess(null);

    try {
      await deleteNote(noteId);
      setConfirmDeleteId(null);
      setActionSuccess('Note permanently deleted.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete note.';
      setActionError(msg);
    } finally {
      setDeletingId(null);
    }
  };

  if (!isHydrated) {
    return (
      <div className="flex items-center gap-2 py-6 text-xs text-[#6B7280]">
        <Loader2 className="h-4 w-4 animate-spin text-[#C81E2B]" />
        <span>Loading personal notes...</span>
      </div>
    );
  }

  if (!isLearner) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-[#4E5563]">
        <div className="flex items-center gap-2 font-semibold text-[#14161A]">
          <Lock className="h-4 w-4 text-[#C81E2B]" strokeWidth={1.5} />
          <span>Personal Notes</span>
        </div>
        <p className="mt-1.5 leading-relaxed">
          Personal Notes are private learner study notes and are available only when signed in as a learner.
        </p>
      </div>
    );
  }

  const charCount = draft.length;
  const inputId = `personal-note-input-${variant}-${courseId}-${lessonId}`;

  return (
    <div className={`min-w-0 ${isPanel ? 'space-y-3.5' : 'space-y-5'}`}>
      {/* Header & Privacy Indicator */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 ${
          isPanel ? 'px-3 py-2.5' : 'px-4 py-3'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <StickyNote className="h-4 w-4 shrink-0 text-[#C81E2B]" strokeWidth={1.6} />
          <h3 className="text-sm font-semibold text-[#14161A]">Personal Notes</h3>
        </div>
        <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#4E5563]">
          <Lock className="h-3 w-3 shrink-0 text-[#C81E2B]" strokeWidth={1.75} />
          <span className="break-words">Your personal notes are private and visible only to you.</span>
        </div>
      </div>

      {/* Note Composer */}
      <form
        onSubmit={handleCreateNote}
        className={`rounded-lg border border-slate-200 bg-white shadow-xs ${
          isPanel ? 'p-3' : 'p-4'
        }`}
      >
        <label htmlFor={inputId} className="block text-xs font-semibold text-[#14161A]">
          Jot down a note for {lessonTitle}
        </label>
        <textarea
          id={inputId}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (composerError) setComposerError(null);
            if (composerSuccess) setComposerSuccess(null);
          }}
          rows={isPanel ? 3 : 3}
          maxLength={MAX_NOTE_LENGTH}
          placeholder="Write key concepts, formulas, or reminders while watching the lesson..."
          className="mt-2 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#14161A] placeholder:text-slate-400 focus:border-[#C81E2B] focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/15"
        />

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleAttachTimestamp}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-[#14161A] transition hover:border-slate-300 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/20"
            >
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#C81E2B]" strokeWidth={1.6} />
              <span>
                {attachedTimestamp !== null
                  ? `Update timestamp (${formatTimestamp(attachedTimestamp)})`
                  : 'Attach current timestamp'}
              </span>
            </button>

            {attachedTimestamp !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#C81E2B]/10 px-2.5 py-1 text-[11px] font-semibold text-[#C81E2B]">
                <span>{formatTimestamp(attachedTimestamp)}</span>
                <span className="uppercase text-[10px] opacity-80">({activeLanguage})</span>
                <button
                  type="button"
                  onClick={() => setAttachedTimestamp(null)}
                  aria-label="Remove attached timestamp"
                  className="ml-0.5 rounded-full p-0.5 hover:bg-[#C81E2B]/20 focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/30"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] tabular-nums text-[#6B7280]">
              {charCount} / {MAX_NOTE_LENGTH}
            </span>
            <button
              type="submit"
              disabled={saving || !draft.trim()}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-[#C81E2B] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#A81622] disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/30"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{saving ? 'Saving...' : 'Save Note'}</span>
            </button>
          </div>
        </div>

        {activeLanguage !== 'en' && (
          <p className="mt-2 text-[11px] text-[#6B7280]">
            Timestamps are recorded against the active audio track ({activeLanguage.toUpperCase()}), as durations may vary slightly across languages.
          </p>
        )}

        {composerError && (
          <div
            role="alert"
            className="mt-2.5 flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{composerError}</span>
          </div>
        )}

        {composerSuccess && (
          <div
            role="status"
            className="mt-2.5 flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{composerSuccess}</span>
          </div>
        )}
      </form>

      {/* Saved Notes List */}
      <div className="space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Saved Notes ({notes.length})
          </h4>
          <button
            type="button"
            onClick={() => void reload()}
            disabled={loading}
            className="inline-flex min-h-[28px] items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#4E5563] hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/20"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {seekNotice && (
          <div
            role="status"
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#4E5563]"
          >
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#C81E2B]" />
            <span>{seekNotice}</span>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {actionSuccess && (
          <div
            role="status"
            className="flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {loading ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-8 text-xs text-[#6B7280]"
          >
            <Loader2 className="h-4 w-4 animate-spin text-[#C81E2B]" />
            <span>Loading your saved notes...</span>
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold">Could not load personal notes</p>
                  <p className="mt-0.5 break-words">{loadError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void reload()}
                className="shrink-0 rounded-md border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-400"
              >
                Retry
              </button>
            </div>
          </div>
        ) : notes.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-4 py-7 text-center text-xs text-[#6B7280]">
            <StickyNote className="mx-auto mb-2 h-5 w-5 text-slate-400" strokeWidth={1.5} />
            <p className="font-medium text-[#14161A]">No personal notes for this lesson yet</p>
            <p className="mt-1">
              Write your first note above while watching the video. Only you can see your notes.
            </p>
          </div>
        ) : (
          <ul className={`space-y-3 ${isPanel ? 'max-h-[380px] overflow-y-auto pr-0.5' : ''}`}>
            {notes.map((note) => {
              const isEditing = editingId === note.id;
              const isConfirmingDelete = confirmDeleteId === note.id;
              const isDeleting = deletingId === note.id;

              return (
                <li
                  key={note.id}
                  className={`rounded-lg border border-slate-200 bg-white shadow-2xs ${
                    isPanel ? 'p-3' : 'p-4'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {note.timestamp_seconds !== null && (
                        <button
                          type="button"
                          onClick={() =>
                            onSeekToTimestamp?.(note.timestamp_seconds!, note.video_language)
                          }
                          title="Jump video to this timestamp"
                          className="inline-flex min-h-[24px] items-center gap-1 rounded-full bg-[#C81E2B]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C81E2B] transition hover:bg-[#C81E2B]/20 focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/30"
                        >
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>{formatTimestamp(note.timestamp_seconds)}</span>
                          {note.video_language && (
                            <span className="uppercase text-[10px] opacity-80">
                              {note.video_language}
                            </span>
                          )}
                        </button>
                      )}
                      <span className="text-[11px] text-[#6B7280]">
                        {formatNoteDate(note.updated_at || note.created_at)}
                      </span>
                    </div>

                    {!isEditing && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditing(note)}
                          className="inline-flex min-h-[28px] items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#4E5563] hover:bg-slate-100 hover:text-[#14161A] focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/20"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>

                        {isConfirmingDelete ? (
                          <div className="inline-flex flex-wrap items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5">
                            <span className="text-[11px] font-medium text-red-700">Delete?</span>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeleteNote(note.id)}
                              className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-red-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-400"
                            >
                              {isDeleting ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded px-2 py-0.5 text-[10px] font-medium text-[#4E5563] hover:bg-white focus:outline-none focus:ring-2 focus:ring-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(note.id);
                              setActionError(null);
                              setActionSuccess(null);
                            }}
                            className="inline-flex min-h-[28px] items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#4E5563] hover:bg-red-50 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="mt-3 space-y-2.5">
                      <textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        rows={3}
                        maxLength={MAX_NOTE_LENGTH}
                        aria-label="Edit personal note content"
                        className="w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#14161A] focus:border-[#C81E2B] focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/15"
                      />

                      {/* Timestamp editing controls */}
                      <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2">
                        <span className="text-[11px] font-medium text-[#4E5563]">
                          Timestamp:
                        </span>
                        {editTimestamp !== null ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#C81E2B]/10 px-2 py-0.5 text-[11px] font-semibold text-[#C81E2B]">
                            <Clock className="h-3 w-3" />
                            <span>{formatTimestamp(editTimestamp)}</span>
                            {editVideoLanguage && (
                              <span className="uppercase text-[10px] opacity-80">
                                ({editVideoLanguage})
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#6B7280]">None</span>
                        )}

                        <button
                          type="button"
                          onClick={handleUseCurrentTimestampForEdit}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-[#14161A] hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/20"
                        >
                          <Clock className="h-3 w-3 text-[#C81E2B]" />
                          <span>Use Current Timestamp</span>
                        </button>

                        {editTimestamp !== null && (
                          <button
                            type="button"
                            onClick={handleRemoveTimestampForEdit}
                            className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-300"
                          >
                            <X className="h-3 w-3" />
                            <span>Remove Timestamp</span>
                          </button>
                        )}
                      </div>

                      {editError && (
                        <p role="alert" className="text-[11px] text-red-600">
                          {editError}
                        </p>
                      )}
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={cancelEditing}
                          disabled={editSaving}
                          className="rounded-md border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-[#4E5563] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(note.id)}
                          disabled={editSaving || !editContent.trim()}
                          className="inline-flex items-center gap-1 rounded-md bg-[#C81E2B] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#A81622] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/30"
                        >
                          {editSaving && <Loader2 className="h-3 w-3 animate-spin" />}
                          <span>{editSaving ? 'Saving...' : 'Save'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-[#14161A]">
                      {note.content}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
