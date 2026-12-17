import { courses, students } from './data';

export type CommunityRole = 'learner' | 'tutor' | 'admin';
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
  { id: 'rajesh-kapoor', name: 'Rajesh Kapoor', avatar: 'RK', role: 'admin', title: 'Executive Lead' },
  { id: 'asha-deshmukh', name: 'Asha Deshmukh', avatar: 'AD', role: 'admin', title: 'Lead GD&T Instructor' },
  { id: 'tutor-account', name: 'Course Tutor', avatar: 'CT', role: 'tutor', title: 'GD&T Course Tutor' },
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
  authors: Object.fromEntries(communityAuthors.map((author) => [author.id, author])),
  updatedAt: '2026-12-16T09:00:00.000Z',
  posts: [
    {
      id: 'general-welcome-chat',
      authorId: 'admin-acqe',
      category: 'general',
      title: 'Welcome to the ACQE Community Hub',
      body: 'Use General Chat for quick updates, sharing inspection photos, PDFs, or study tips. Switch to the Topic / Course tab anytime you want to optionally tag a specific course or chapter.',
      courseId: null,
      chapterId: null,
      tags: ['welcome', 'community'],
      attachments: [],
      isQuestion: false,
      status: 'open',
      pinned: true,
      locked: false,
      likesCount: 16,
      reactions: { '👍': ['arjun-mehta', 'priya-sharma'], '🔥': ['rohan-deshmukh'] },
      viewsCount: 245,
      createdAt: '2026-12-16T09:00:00.000Z',
    },
    {
      id: 'datum-simulator',
      authorId: 'arjun-mehta',
      category: 'topic',
      title: 'How do you establish a datum reference frame on a thin-wall part?',
      body: 'I am working with a thin-wall housing and the part flexes slightly in the vise. What is your preferred setup to establish primary, secondary, and tertiary datums without distorting the part?',
      courseId: 'gdt-fundamentals',
      chapterId: '03',
      tags: ['datums', 'inspection'],
      attachments: [],
      isQuestion: true,
      status: 'unanswered',
      pinned: false,
      locked: false,
      likesCount: 8,
      reactions: { '💡': ['sneha-patil'] },
      viewsCount: 124,
      createdAt: '2026-12-16T08:30:00.000Z',
    },
    {
      id: 'general-shopfloor-tip',
      authorId: 'rohan-deshmukh',
      category: 'general',
      title: '',
      body: 'Quick tip from today’s shop-floor calibration check: always let granite surface plates and test parts soak at 20 °C for at least 30 minutes before taking repeatability readings.',
      courseId: null,
      chapterId: null,
      tags: ['metrology', 'shopfloor'],
      attachments: [],
      isQuestion: false,
      status: 'open',
      pinned: false,
      locked: false,
      likesCount: 9,
      reactions: { '👍': ['asha-deshmukh', 'priya-sharma'] },
      viewsCount: 88,
      createdAt: '2026-12-15T18:20:00.000Z',
    },
    {
      id: 'position-tolerance',
      authorId: 'priya-sharma',
      category: 'topic',
      title: 'Position tolerance: when should MMC apply to the datum feature?',
      body: 'I understand bonus tolerance on the controlled feature, but I am unsure when datum feature mobility is appropriate. Could someone explain it with a practical inspection example?',
      courseId: 'gdt-fundamentals',
      chapterId: '06',
      tags: ['position', 'mmc'],
      attachments: [],
      isQuestion: true,
      status: 'answered',
      pinned: false,
      locked: false,
      likesCount: 14,
      reactions: { '❤️': ['arjun-mehta'] },
      viewsCount: 218,
      createdAt: '2026-12-15T13:10:00.000Z',
    },
    {
      id: 'announcement-dec',
      authorId: 'asha-deshmukh',
      category: 'topic',
      title: 'December cohort: open lab and measurement clinic',
      body: 'The next GD&T open lab is scheduled for Friday. Bring one drawing or inspection challenge and we will work through datum strategy, probe access, and report interpretation together.',
      courseId: 'gdt-fundamentals',
      chapterId: '05',
      tags: ['announcement', 'open-lab'],
      attachments: [],
      isQuestion: false,
      status: 'answered',
      pinned: true,
      locked: false,
      likesCount: 21,
      reactions: { '🔥': ['priya-sharma', 'sneha-patil'] },
      viewsCount: 306,
      createdAt: '2026-12-14T09:00:00.000Z',
    },
    {
      id: 'profile-flatness',
      authorId: 'sneha-patil',
      category: 'topic',
      title: 'Flatness callout on a cast surface — how should I inspect it?',
      body: 'The drawing calls out flatness on a cast mounting face. Would you inspect the full surface as-is or first define a cleaned-up area? I would appreciate recommendations for a repeatable setup.',
      courseId: 'gdt-fundamentals',
      chapterId: '04',
      tags: ['flatness', 'inspection'],
      attachments: [],
      isQuestion: true,
      status: 'unanswered',
      pinned: false,
      locked: false,
      likesCount: 5,
      reactions: {},
      viewsCount: 92,
      createdAt: '2026-12-13T16:45:00.000Z',
    },
  ],
  comments: [
    {
      id: 'answer-position',
      postId: 'position-tolerance',
      authorId: 'asha-deshmukh',
      body: 'Start with the datum reference frame shown on the drawing. Datum feature shift is useful only when the referenced datum feature has a stated material boundary modifier and the setup permits the movement; verify the exact standard and inspection plan for your part.',
      attachments: [],
      parentId: null,
      isAccepted: true,
      reactions: { '👍': ['priya-sharma', 'rohan-deshmukh'] },
      createdAt: '2026-12-15T15:40:00.000Z',
    },
    {
      id: 'reply-position',
      postId: 'position-tolerance',
      authorId: 'priya-sharma',
      body: 'That distinction between the drawing modifier and the actual setup helps a lot. Thank you!',
      attachments: [],
      parentId: 'answer-position',
      replyToPreview: {
        authorName: 'Asha Deshmukh',
        snippet: 'Start with the datum reference frame shown on the drawing...',
      },
      isAccepted: false,
      reactions: {},
      createdAt: '2026-12-15T16:05:00.000Z',
    },
    {
      id: 'comment-welcome-1',
      postId: 'general-welcome-chat',
      authorId: 'arjun-mehta',
      body: 'Glad to have General Chat + PDF sharing in one place. Looking forward to sharing fixture sketches here!',
      attachments: [],
      parentId: null,
      isAccepted: false,
      reactions: { '👍': ['admin-acqe'] },
      createdAt: '2026-12-16T09:15:00.000Z',
    },
  ],
  likes: [],
  reports: [],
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
    | { action: 'accept'; commentId: string },
): Promise<CommunityStore> {
  const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<CommunityStore>(res);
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
