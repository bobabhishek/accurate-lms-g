/** Community feature settings. Keep copy, routes, paging and scoring in this module. */
export const COMMUNITY_CONFIG = {
  postPoints: 5,
  doubtAnswerPoints: 10,
  receivedUpvotePoints: 2,
  pageSize: 8,
  leaderboardSize: 5,
  coursesRoute: '/courses', // Matches the existing catalog entry in AppHeader navigation.
  coursesLabel: 'Courses & Certification',
  feedLabel: 'Activity feed',
  questionsLabel: 'Q&A / Doubts',
  leaderboardLabel: 'Leaderboard',
} as const;
