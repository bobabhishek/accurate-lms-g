'use client';

import { CheckCircle2, Edit3, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LessonRatingRecord, LessonRatingValue } from '../lib/learner-progress';

const STAR_LABELS: Record<LessonRatingValue, string> = {
  1: '1 - Needs improvement',
  2: '2 - Fair',
  3: '3 - Good',
  4: '4 - Very good',
  5: '5 - Excellent',
};

const STAR_VALUES: LessonRatingValue[] = [1, 2, 3, 4, 5];

export default function LessonRatingPrompt({
  chapterNo,
  chapterTitle,
  existingRating,
  onSubmit,
  requireToAdvance = true,
  hasNextStep = true,
}: {
  chapterNo: string;
  chapterTitle: string;
  existingRating?: LessonRatingRecord | null;
  onSubmit: (stars: LessonRatingValue, comment?: string) => void;
  requireToAdvance?: boolean;
  hasNextStep?: boolean;
}) {
  const [selectedStars, setSelectedStars] = useState<LessonRatingValue | null>(
    existingRating?.stars ?? null,
  );
  const [hoveredStars, setHoveredStars] = useState<LessonRatingValue | null>(null);
  const [comment, setComment] = useState<string>(existingRating?.comment ?? '');
  const [isEditing, setIsEditing] = useState<boolean>(!existingRating);

  useEffect(() => {
    if (existingRating) {
      setSelectedStars(existingRating.stars);
      setComment(existingRating.comment ?? '');
      setIsEditing(false);
    } else {
      setSelectedStars(null);
      setComment('');
      setIsEditing(true);
    }
  }, [chapterNo, existingRating]);

  const activePreview = hoveredStars ?? selectedStars;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStars) return;
    onSubmit(selectedStars, comment);
    setIsEditing(false);
  };

  if (existingRating && !isEditing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="tabular-nums">Rated {existingRating.stars}/5</span>
          </span>
          <div className="flex items-center gap-0.5" aria-label={`Rated ${existingRating.stars} out of 5 stars`}>
            {STAR_VALUES.map((val) => (
              <Star
                key={val}
                className={`h-3.5 w-3.5 ${
                  val <= existingRating.stars
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-300'
                }`}
                strokeWidth={1.5}
              />
            ))}
          </div>
          <span className="text-xs text-[#6B7280] tabular-nums">+5 pts</span>
          {existingRating.comment && (
            <span className="truncate text-xs text-[#4E5563] max-w-[320px]">
              &ldquo;{existingRating.comment}&rdquo;
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-[#4E5563] transition-colors hover:border-slate-300 hover:text-[#14161A]"
        >
          <Edit3 className="h-3 w-3" strokeWidth={1.5} />
          <span>Edit rating</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-[11px] font-medium text-[#C81E2B]">
            Lesson feedback · Chapter {chapterNo}
          </span>
          <h3 className="mt-0.5 text-sm font-semibold text-[#14161A]">
            Rate &ldquo;{chapterTitle}&rdquo;
          </h3>
        </div>
        {requireToAdvance && !existingRating && hasNextStep && (
          <span className="inline-flex w-fit items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-[#4E5563]">
            Select 1 to 5 stars to unlock next
          </span>
        )}
      </div>

      {/* 1-5 Star Selector */}
      <div className="flex flex-wrap items-center gap-3">
        <div
          className="inline-flex items-center gap-1.5"
          role="radiogroup"
          aria-label="Lesson star rating"
          onMouseLeave={() => setHoveredStars(null)}
        >
          {STAR_VALUES.map((val) => {
            const isActive = activePreview !== null && val <= activePreview;
            return (
              <button
                key={val}
                type="button"
                role="radio"
                aria-checked={selectedStars === val}
                aria-label={STAR_LABELS[val]}
                onMouseEnter={() => setHoveredStars(val)}
                onClick={() => setSelectedStars(val)}
                className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                  selectedStars === val
                    ? 'border-amber-400 bg-amber-50'
                    : isActive
                    ? 'border-amber-200 bg-amber-50/50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <Star
                  className={`h-5 w-5 transition-colors ${
                    isActive ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                  }`}
                  strokeWidth={1.5}
                />
              </button>
            );
          })}
        </div>

        <span className="text-xs font-medium text-[#4E5563] tabular-nums">
          {activePreview ? STAR_LABELS[activePreview] : 'Click a star to rate'}
        </span>
      </div>

      {/* Optional Comment */}
      <div>
        <label htmlFor={`lesson-rating-comment-${chapterNo}`} className="sr-only">
          Feedback comment
        </label>
        <textarea
          id={`lesson-rating-comment-${chapterNo}`}
          rows={2}
          maxLength={240}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share quick feedback on clarity or pacing (optional)"
          className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-[#14161A] placeholder:text-[#6B7280] focus:border-[#C81E2B] focus:bg-white focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[#6B7280]">
          Your rating helps trainers surface the most helpful lessons (+5 pts).
        </span>
        <div className="flex items-center gap-2">
          {existingRating && (
            <button
              type="button"
              onClick={() => {
                setSelectedStars(existingRating.stars);
                setComment(existingRating.comment ?? '');
                setIsEditing(false);
              }}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#4E5563] transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={!selectedStars}
            className="inline-flex h-9 items-center rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {existingRating
              ? 'Update Rating'
              : hasNextStep
              ? 'Submit Rating & Unlock Next'
              : 'Submit Rating'}
          </button>
        </div>
      </div>
    </form>
  );
}

