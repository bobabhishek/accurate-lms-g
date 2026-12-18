import { courses, students } from './data';

export type CommunityRole = 'learner' | 'manager' | 'admin';
export type CommunityCategory = 'general' | 'topic';
export type CommunityPostStatus = 'open' | 'answered' | 'unanswered';
export type CommunityTargetType = 'post' | 'comment';
export type CommunityAttachmentKind = 'image' | 'pdf' | 'file';

export const COMMUNITY_REACTION_EMOJIS = ['👍', '❤️', '🔥', '💡'] as const;

export type CommunityAttachment = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: CommunityAttachmentKind;
  url: string;
};

export type CommunityAuthor = {
  id: string;
  name: string;
  avatar: string;
  role: CommunityRole;
  title: string;
  batchId?: string;
};

export type CommunityPost = {
  id: string;
  authorId: string;
  authorSnapshot?: CommunityAuthor;
  category: CommunityCategory;
  title: string;
  body: string;
  courseId?: string | null;
  chapterId?: string | null;
  tags: string[];
  attachments: CommunityAttachment[];
  isQuestion: boolean;
  status: CommunityPostStatus;
  pinned: boolean;
  locked: boolean;
  likesCount: number;
  reactions: Record<string, string[]>;
  viewsCount: number;
  createdAt: string;
  editedAt?: string;
};

export type CommunityComment = {
  id: string;
  postId: string;
  authorId: string;
  authorSnapshot?: CommunityAuthor;
  body: string;
  attachments: CommunityAttachment[];
  parentId: string | null;
  replyToPreview?: {
    authorName: string;
    snippet: string;
  } | null;
  isAccepted: boolean;
  deleted?: boolean;
  deletedByRole?: 'author' | 'admin';
  reactions: Record<string, string[]>;
  createdAt: string;
};

export type CommunityLike = {
  userId: string;
  targetType: CommunityTargetType;
  targetId: string;
};

export type CommunityReport = {
  id: string;
  targetType: CommunityTargetType;
  targetId: string;
  reason: string;
  reporterId: string;
  status: 'open' | 'reviewed';
  createdAt?: string;
};

export type CommunityStore = {
  posts: CommunityPost[];
  comments: CommunityComment[];
  likes: CommunityLike[];
  reports: CommunityReport[];
  authors: Record<string, CommunityAuthor>;
  updatedAt: string;
};

const staffAuthors: CommunityAuthor[] = [
  { id: 'rajesh-kapoor', name: 'Rajesh Kapoor', avatar: 'RK', role: 'manager', title: 'Executive Lead' },
  { id: 'bhakti-deshmukh', name: 'Bhakti Deshmukh', avatar: 'BD', role: 'manager', title: 'Lead GD&T Instructor' },
  { id: 'admin-acqe', name: 'Academy Admin', avatar: 'AA', role: 'admin', title: 'Community & LMS Admin' },
];

export const communityAuthors: CommunityAuthor[] = [
  ...students.map((student) => ({
    id: student.id,
    name: student.name,
    avatar: student.avatar,
    role: 'learner' as const,
    title: student.role,
    batchId: student.batchId,
  })),
  ...staffAuthors,
];

export function getCommunityAuthor(
  authorId: string,
  extraAuthors?: Record<string, CommunityAuthor>,
  snapshot?: CommunityAuthor,
): CommunityAuthor {
  return (
    extraAuthors?.[authorId] ??
    communityAuthors.find((author) => author.id === authorId) ??
    snapshot ?? {
      id: authorId,
      name: 'Academy member',
      avatar: 'AM',
      role: 'learner',
      title: 'Learner',
    }
  );
}

export const seedCommunityStore: CommunityStore = {
  authors: {},
  posts: [],
  comments: [],
  likes: [],
  reports: [],
  updatedAt: new Date(0).toISOString(),
};

export function getCourseLabel(courseId?: string | null): string {
  if (!courseId) return 'General';
  return courses.find((course) => course.id === courseId)?.shortTitle ?? 'Topic discussion';
}

export function getChapterLabel(courseId?: string | null, chapterId?: string | null): string {
  if (!courseId || !chapterId) return 'Open topic';
  const course = courses.find((item) => item.id === courseId);
  const chapter = course?.lessons.find((lesson) => lesson.no === chapterId);
  return chapter ? `Ch. ${chapter.no} · ${chapter.title}` : 'Open topic';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function parseApiResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Request failed. Please try again.');
  }
  return data as T;
}

export async function fetchCommunityStore(): Promise<CommunityStore> {
  const res = await fetch('/api/community/', { cache: 'no-store' });
  return parseApiResponse<CommunityStore>(res);
}

export async function uploadCommunityFiles(files: File[]): Promise<CommunityAttachment[]> {
  if (files.length === 0) return [];
  const form = new FormData();
  files.forEach((file) => form.append('files', file));
  const res = await fetch('/api/community/upload/', {
    method: 'POST',
    body: form,
  });
  const data = await parseApiResponse<{ attachments: CommunityAttachment[] }>(res);
  return data.attachments;
}

export async function apiCreatePost(input: {
  category: CommunityCategory;
  title?: string;
  body: string;
  courseId?: string | null;
  chapterId?: string | null;
  tags?: string[];
  attachments?: CommunityAttachment[];
  isQuestion?: boolean;
}): Promise<{ store: CommunityStore; postId: string }> {
  const res = await fetch('/api/community/posts/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseApiResponse<{ store: CommunityStore; postId: string }>(res);
}

export async function apiDeletePost(postId: string): Promise<CommunityStore> {
  const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}/`, {
    method: 'DELETE',
  });
  return parseApiResponse<CommunityStore>(res);
}

export async function apiUpdatePost(
  postId: string,
  payload:
    | { action: 'pin' | 'lock' | 'view' }
    | { action: 'edit'; title: string; body: string }
    | { action: 'accept'; commentId: string },
): Promise<CommunityStore> {
  const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<CommunityStore>(res);
}

export type CommunityLeaderboardEntry = {
  authorId: string;
  points: number;
  rank: number;
};

export async function fetchCommunityLeaderboard(): Promise<{
  entries: CommunityLeaderboardEntry[];
  currentUser: CommunityLeaderboardEntry | null;
}> {
  const res = await fetch('/api/community/leaderboard/', { cache: 'no-store' });
  return parseApiResponse(res);
}

export async function apiAddComment(input: {
  postId: string;
  body: string;
  parentId?: string | null;
  attachments?: CommunityAttachment[];
}): Promise<CommunityStore> {
  const res = await fetch('/api/community/comments/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseApiResponse<CommunityStore>(res);
}

export async function apiDeleteComment(commentId: string): Promise<CommunityStore> {
  const res = await fetch(`/api/community/comments/${encodeURIComponent(commentId)}/`, {
    method: 'DELETE',
  });
  return parseApiResponse<CommunityStore>(res);
}

export async function apiToggleReaction(input: {
  targetType: CommunityTargetType;
  targetId: string;
  mode: 'like' | 'emoji';
  emoji?: string;
}): Promise<CommunityStore> {
  const res = await fetch('/api/community/reactions/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseApiResponse<CommunityStore>(res);
}

export async function apiReportContent(input: {
  targetType: CommunityTargetType;
  targetId: string;
  reason: string;
}): Promise<CommunityStore> {
  const res = await fetch('/api/community/reports/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseApiResponse<CommunityStore>(res);
}
