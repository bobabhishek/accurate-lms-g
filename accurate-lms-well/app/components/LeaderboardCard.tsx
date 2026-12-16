'use client';

import { Award, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { students, type Student } from '../lib/data';
import { useLearnerProgress } from '../lib/learner-progress';

export type LeaderboardEntry = {
  student: Student;
  rank: number;
  points: number;
  chaptersCompleted: number;
  avgScore: number;
  paceLabel: string;
  isCurrentUser: boolean;
};

export function useCohortLeaderboard() {
  const { user } = useAuth();
  const { getCompletedChapterCount, totalLeaderboardPoints } = useLearnerProgress();

  const entries = useMemo<LeaderboardEntry[]>(() => {
    const activeCount = getCompletedChapterCount('gdt-fundamentals');

    const raw = students.map((student) => {
      const baselineChapters = student.completedLessons['gdt-fundamentals']?.length ?? 0;
      const isCurrentUser = Boolean(user?.studentId && user.studentId === student.id);
      const chaptersCompleted = isCurrentUser
        ? Math.max(baselineChapters, activeCount)
        : baselineChapters;
      const extraChapterPts = isCurrentUser
        ? Math.max(0, chaptersCompleted - baselineChapters) * 20
        : 0;
      const points = isCurrentUser
        ? student.leaderboardPoints + extraChapterPts + totalLeaderboardPoints
        : student.leaderboardPoints;

      const avgScore = student.scores['gdt-fundamentals'] ?? 0;
      const paceLabel = student.completionDays
        ? `${student.completionDays}d finish`
        : `${student.loginDaysLast14}/14d streak`;

      return {
        student,
        rank: 0,
        points,
        chaptersCompleted,
        avgScore,
        paceLabel,
        isCurrentUser,
      };
    });

    raw.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.chaptersCompleted !== a.chaptersCompleted) {
        return b.chaptersCompleted - a.chaptersCompleted;
      }
      return b.student.firstAttemptPassRate - a.student.firstAttemptPassRate;
    });

    return raw.map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));
  }, [user?.studentId, getCompletedChapterCount, totalLeaderboardPoints]);

  const currentUserEntry = useMemo(
    () => entries.find((entry) => entry.isCurrentUser) ?? null,
    [entries],
  );

  return { entries, currentUserEntry };
}

export default function LeaderboardCard({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { entries, currentUserEntry } = useCohortLeaderboard();
  const [expanded, setExpanded] = useState(!compact);

  const visibleEntries = useMemo(() => {
    if (expanded) return entries;
    const topFive = entries.slice(0, 5);
    if (currentUserEntry && !topFive.some((e) => e.isCurrentUser)) {
      return [...topFive.slice(0, 4), currentUserEntry];
    }
    return topFive;
  }, [entries, expanded, currentUserEntry]);

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/90 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-[#F5F6F8] text-[#4E5563]">
            <Trophy className="h-4 w-4" strokeWidth={1.5} />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[#14161A]">Cohort Leaderboard</h3>
            <p className="text-xs text-[#687080]">
              Ranked by chapters, assessment checks, Gate-Pass exams, and pace
            </p>
          </div>
        </div>

        {currentUserEntry && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs">
            <span className="text-[#4E5563]">Your rank</span>
            <span className="font-mono font-semibold text-[#C81E2B] tabular-nums">
              #{currentUserEntry.rank}
            </span>
            <span className="text-slate-300">·</span>
            <span className="font-mono font-semibold text-[#14161A] tabular-nums">
              {currentUserEntry.points} pts
            </span>
          </div>
        )}
      </div>

      {/* Column Headers */}
      <div className="grid grid-cols-12 items-center border-b border-slate-200/70 bg-[#F5F6F8] px-5 py-2 text-[11px] font-medium text-[#687080]">
        <div className="col-span-2 sm:col-span-1">Rank</div>
        <div className="col-span-6 sm:col-span-5">Learner</div>
        <div className="hidden sm:block sm:col-span-2 text-right">Chapters</div>
        <div className="hidden sm:block sm:col-span-2 text-right">Pace / Avg</div>
        <div className="col-span-4 sm:col-span-2 text-right">Points</div>
      </div>

      <div className="divide-y divide-slate-200/70">
        {visibleEntries.map((entry) => {
          const rankTone =
            entry.rank === 1
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : entry.rank === 2
              ? 'border-slate-300 bg-[#F0F2F5] text-[#14161A]'
              : entry.rank === 3
              ? 'border-rose-200 bg-rose-50 text-[#C81E2B]'
              : 'border-slate-200 bg-white text-[#687080]';

          return (
            <div
              key={entry.student.id}
              className={`grid grid-cols-12 items-center px-5 py-3 text-xs transition-colors ${
                entry.isCurrentUser
                  ? 'border-l-2 border-l-[#C81E2B] bg-rose-50/35'
                  : 'hover:bg-[#F5F6F8]/70'
              }`}
            >
              <div className="col-span-2 sm:col-span-1">
                <span
                  className={`inline-flex h-6 min-w-[26px] items-center justify-center rounded-md border px-1.5 font-mono text-[11px] font-semibold tabular-nums ${rankTone}`}
                >
                  #{entry.rank}
                </span>
              </div>

              <div className="col-span-6 sm:col-span-5 min-w-0 pr-2">
                <div className="flex items-center gap-2">
                  <span className="truncate font-semibold text-[#14161A]">
                    {entry.student.name}
                  </span>
                  {entry.isCurrentUser && (
                    <span className="shrink-0 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-[#C81E2B]">
                      You
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-[#687080]">
                  {entry.student.role} · {entry.student.batchId}
                </p>
              </div>

              <div className="hidden sm:block sm:col-span-2 text-right font-mono text-[#14161A] tabular-nums">
                {entry.chaptersCompleted}/9
              </div>

              <div className="hidden sm:block sm:col-span-2 text-right font-mono text-[11px] text-[#4E5563] tabular-nums">
                {entry.paceLabel} · {entry.avgScore}%
              </div>

              <div className="col-span-4 sm:col-span-2 text-right">
                <span className="font-mono font-semibold text-[#14161A] tabular-nums">
                  {entry.points}
                </span>
                <span className="ml-1 text-[11px] text-[#687080]">pts</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer / Formula Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 bg-[#F5F6F8] px-5 py-2.5 text-[11px] text-[#687080]">
        <span className="inline-flex items-center gap-1.5">
          <Award className="h-3.5 w-3.5 text-[#4E5563]" strokeWidth={1.5} />
          <span>+20 chapter · +15 check · +75 first-try Gate-Pass · +5 rating</span>
        </span>
        {compact && entries.length > 5 && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="font-medium text-[#C81E2B] hover:underline"
          >
            {expanded ? 'Show top 5' : `View all ${entries.length} learners`}
          </button>
        )}
      </div>
    </div>
  );
}
