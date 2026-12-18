import { computeRatingSummary, type CourseDetail, type CourseRatingSummary, type ProjectedCertWindow, type Student } from './data';
import { unit1Quizzes } from './unit1-quizzes';

export type CandidateFilter = 'all' | 'certified' | '1-2_weeks' | 'attention';
export type CandidateLimit = 'top5' | 'top10' | 'all';

export type RankedCandidate = {
  student: Student;
  rank: number;
  readinessScore: number;
  paceScore: number;
  paceDisplay: string;
  avgScore: number;
  progressPct: number;
  certWindowLabel: string;
  projectReady: boolean;
};

export type TalentRecommendation = {
  id: string;
  category: string;
  headline: string;
  detail: string;
  tone: 'emerald' | 'neutral' | 'crimson';
  href: string;
  actionLabel: string;
};

export type LiveCourseQualitySummary = {
  course: CourseDetail;
  ratingSummary: CourseRatingSummary;
  viewsCount: number;
  completedCount: number;
  pausedOrDroppedCount: number;
  inProgressCount: number;
  completionRatePct: number;
};

export function formatCertWindowLabel(win: ProjectedCertWindow): string {
  switch (win) {
    case 'certified':
      return 'Certified';
    case '1-2_weeks':
      return 'Certifies in 1–2 wks';
    case '3-4_weeks':
      return 'Certifies in 3–4 wks';
    case 'at_risk':
      return 'At risk · Needs support';
  }
}

export function computePaceScore(student: Student): number {
  if (typeof student.completionDays === 'number') {
    // 7d or under = 100, 14d = 90, 21d = 75, 45d+ = 40
    const score = 110 - student.completionDays * 1.5;
    return Math.max(35, Math.min(100, Math.round(score)));
  }
  const progress = student.progress['gdt-fundamentals'] ?? 0;
  const sessions = student.weeklySessions ?? 0;
  const sessionWeight = Math.min(40, sessions * 7);
  return Math.max(20, Math.min(92, Math.round(progress * 0.65 + sessionWeight)));
}

export function computeProjectReadinessScore(
  student: Student,
  passThreshold: number,
): number {
  const accuracy = student.firstAttemptPassRate ?? 0;
  const consistency = student.consistencyScore ?? 0;
  const pace = computePaceScore(student);
  const progress = student.progress['gdt-fundamentals'] ?? 0;
  const certBonus =
    student.certificateStatus === 'issued'
      ? 100
      : student.certificateStatus === 'pending_approval'
      ? 92
      : progress;
  const thresholdAdj =
    (student.scores['gdt-fundamentals'] ?? 0) >= passThreshold ? 4 : -6;

  const raw =
    accuracy * 0.35 +
    consistency * 0.25 +
    pace * 0.2 +
    certBonus * 0.2 +
    thresholdAdj;

  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function rankProjectCandidates(
  studentList: Student[],
  passThreshold: number,
  filter: CandidateFilter = 'all',
  limit: CandidateLimit = 'top5',
): RankedCandidate[] {
  const enriched = studentList.map((student) => {
    const readinessScore = computeProjectReadinessScore(student, passThreshold);
    const paceScore = computePaceScore(student);
    const avgScore = student.scores['gdt-fundamentals'] ?? 0;
    const progressPct = student.progress['gdt-fundamentals'] ?? 0;
    const paceDisplay = student.completionDays
      ? `${student.completionDays}d total`
      : `${student.weeklySessions} sess/wk`;
    const projectReady =
      student.certificateStatus === 'issued' ||
      (readinessScore >= 82 && student.firstAttemptPassRate >= passThreshold);

    return {
      student,
      rank: 0,
      readinessScore,
      paceScore,
      paceDisplay,
      avgScore,
      progressPct,
      certWindowLabel: formatCertWindowLabel(student.projectedCertWindow),
      projectReady,
    };
  });

  enriched.sort((a, b) => {
    if (b.readinessScore !== a.readinessScore) {
      return b.readinessScore - a.readinessScore;
    }
    return b.student.firstAttemptPassRate - a.student.firstAttemptPassRate;
  });

  const ranked = enriched.map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  const filtered = ranked.filter((entry) => {
    if (filter === 'certified') return entry.student.certificateStatus === 'issued';
    if (filter === '1-2_weeks') return entry.student.projectedCertWindow === '1-2_weeks';
    if (filter === 'attention') {
      return (
        entry.student.projectedCertWindow === 'at_risk' ||
        entry.student.status === 'idle' ||
        (entry.avgScore > 0 && entry.avgScore < passThreshold)
      );
    }
    return true;
  });

  if (limit === 'top5') return filtered.slice(0, 5);
  if (limit === 'top10') return filtered.slice(0, 10);
  return filtered;
}

export function generateTalentRecommendations(
  studentList: Student[],
  passThreshold: number,
): TalentRecommendation[] {
  const ranked = rankProjectCandidates(studentList, passThreshold, 'all', 'all');
  const deployReady = ranked.filter((c) => c.projectReady);
  const pipeline1to2 = ranked.filter((c) => c.student.projectedCertWindow === '1-2_weeks');

  // Identify lowest average scoring chapter across cohort
  let weakestChapterNo = 5;
  let weakestAvg = 100;
  let weakestTitle = 'Orientation Tolerances';
  for (const ch of unit1Quizzes) {
    const scores = studentList
      .map((s) => s.chapterScores[ch.chapter])
      .filter((v): v is number => typeof v === 'number' && v > 0);
    if (scores.length === 0) continue;
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    if (avg < weakestAvg) {
      weakestAvg = avg;
      weakestChapterNo = ch.chapter;
      weakestTitle = ch.shortTitle;
    }
  }

  const fastNames = deployReady
    .slice(0, 2)
    .map((c) => c.student.name)
    .join(', ');

  return [
    {
      id: 'rec-deploy',
      category: 'Project Staffing',
      headline: `${deployReady.length} candidates ready for client project proposal`,
      detail: fastNames
        ? `${fastNames} lead on first-attempt accuracy (${passThreshold}%+ threshold) and 10+ day consistency.`
        : `Review top ranked cohort learners meeting the ${passThreshold}% benchmark.`,
      tone: 'emerald',
      href: '/manager/students?filter=ready',
      actionLabel: 'Inspect ready candidates',
    },
    {
      id: 'rec-pipeline',
      category: 'Certification Forecast',
      headline: `${pipeline1to2.length} learners projected to certify within 1–2 weeks`,
      detail: `Active learners averaging ${
        pipeline1to2.length > 0
          ? Math.round(
              pipeline1to2.reduce((s, c) => s + c.student.loginDaysLast14, 0) /
                pipeline1to2.length,
            )
          : 0
      }/14 login days need final gate sign-off and lab verification.`,
      tone: 'neutral',
      href: '/manager/reports#certificates',
      actionLabel: 'Review sign-off queue',
    },
    {
      id: 'rec-curriculum',
      category: 'Course Friction Signal',
      headline: `Chapter ${String(weakestChapterNo).padStart(2, '0')} (${weakestTitle}) shows lowest avg at ${weakestAvg}%`,
      detail:
        weakestAvg < passThreshold + 5
          ? `Below cohort comfort margin against ${passThreshold}% rule; review pacing and examples.`
          : `Remaining cohort chapters exceed target threshold across active learners.`,
      tone: weakestAvg < passThreshold ? 'crimson' : 'neutral',
      href: '/manager/analytics',
      actionLabel: 'Open Course Analytics',
    },
  ];
}

export function getLiveCourseQualitySummary(
  course: CourseDetail,
  cohortStudents: Student[],
  sharedRatingSummary?: CourseRatingSummary,
): LiveCourseQualitySummary {
  const ratingSummary =
    sharedRatingSummary ??
    course.ratingSummary ??
    computeRatingSummary({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
  const completedCount = cohortStudents.filter(
    (s) =>
      s.certificateStatus === 'issued' ||
      s.certificateStatus === 'pending_approval' ||
      (s.progress[course.id] ?? 0) >= 85,
  ).length;
  const pausedOrDroppedCount = cohortStudents.filter(
    (s) => s.status === 'idle' || s.projectedCertWindow === 'at_risk',
  ).length;
  const inProgressCount = Math.max(0, cohortStudents.length - completedCount - pausedOrDroppedCount);
  const viewsCount =
    course.qualityMetrics?.viewsCount ??
    cohortStudents.reduce(
      (sum, s) => sum + (s.completedLessons[course.id]?.length ?? 0) * 14,
      0,
    );
  const completionRatePct =
    cohortStudents.length > 0
      ? Math.round(
          cohortStudents.reduce((sum, s) => sum + (s.progress[course.id] ?? 0), 0) /
            cohortStudents.length,
        )
      : 0;

  return {
    course,
    ratingSummary,
    viewsCount,
    completedCount,
    pausedOrDroppedCount,
    inProgressCount,
    completionRatePct,
  };
}

