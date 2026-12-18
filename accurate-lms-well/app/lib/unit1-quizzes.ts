'use client';

import { useEffect, useState } from 'react';
import { useLmsStore } from './lms-store';
import type { Unit1QuizProgress } from './unit1-quizzes-data';

export * from './unit1-quizzes-data';

export function useUnit1QuizProgress() {
  const { learnerProgress, postProgress } = useLmsStore();
  const [optimistic, setOptimistic] = useState<Unit1QuizProgress>(
    learnerProgress.chapterQuizProgress ?? {},
  );

  useEffect(() => {
    setOptimistic(learnerProgress.chapterQuizProgress ?? {});
  }, [learnerProgress.chapterQuizProgress]);

  const selectOption = (chapterNumber: number, questionNo: number, optionIndex: number) => {
    const prevChapter = optimistic[chapterNumber] ?? { selected: {}, checked: {} };
    if (prevChapter.checked[questionNo]) return;
    setOptimistic((prev) => ({
      ...prev,
      [chapterNumber]: {
        ...prevChapter,
        selected: { ...prevChapter.selected, [questionNo]: optionIndex },
      },
    }));
    void postProgress({
      action: 'chapter_quiz_action',
      chapterNo: chapterNumber,
      op: 'select',
      questionNo,
      optionIndex,
    });
  };

  const checkQuestion = (chapterNumber: number, questionNo: number) => {
    const prevChapter = optimistic[chapterNumber] ?? { selected: {}, checked: {} };
    if (typeof prevChapter.selected[questionNo] !== 'number') return;
    setOptimistic((prev) => ({
      ...prev,
      [chapterNumber]: {
        ...prevChapter,
        checked: { ...prevChapter.checked, [questionNo]: true },
      },
    }));
    void postProgress({
      action: 'chapter_quiz_action',
      chapterNo: chapterNumber,
      op: 'check',
      questionNo,
    });
  };

  const checkAllAnswered = (chapterNumber: number) => {
    const prevChapter = optimistic[chapterNumber] ?? { selected: {}, checked: {} };
    const nextChecked = { ...prevChapter.checked };
    let changed = false;
    for (const [qNoStr, optIdx] of Object.entries(prevChapter.selected)) {
      const qNo = Number(qNoStr);
      if (typeof optIdx === 'number' && !nextChecked[qNo]) {
        nextChecked[qNo] = true;
        changed = true;
      }
    }
    if (!changed) return;
    setOptimistic((prev) => ({
      ...prev,
      [chapterNumber]: {
        ...prevChapter,
        checked: nextChecked,
      },
    }));
    void postProgress({
      action: 'chapter_quiz_action',
      chapterNo: chapterNumber,
      op: 'check_all',
    });
  };

  const resetChapter = (chapterNumber: number) => {
    setOptimistic((prev) => {
      const next = { ...prev };
      delete next[chapterNumber];
      return next;
    });
    void postProgress({
      action: 'chapter_quiz_action',
      chapterNo: chapterNumber,
      op: 'reset',
    });
  };

  return {
    progress: optimistic,
    selectOption,
    checkQuestion,
    checkAllAnswered,
    resetChapter,
  };
}
