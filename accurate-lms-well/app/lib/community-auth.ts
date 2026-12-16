import type { NextRequest } from 'next/server';
import {
  communityAuthors,
  type CommunityAuthor,
  type CommunityComment,
  type CommunityPost,
  type CommunityRole,
} from './community';

export type ServerCommunityUser = {
  id: string;
  name: string;
  avatar: string;
  role: 'learner' | 'manager';
  communityRole: CommunityRole;
  title: string;
  batchId?: string;
};

const KNOWN_AUTHORS = new Map<string, CommunityAuthor>(
  communityAuthors.map((author) => [author.id, author]),
);

export function getServerCommunityUser(req: NextRequest): ServerCommunityUser | null {
  const sessionRole = req.cookies.get('acqe_session')?.value;
  if (sessionRole !== 'learner' && sessionRole !== 'manager') {
    return null;
  }

  const rawUser = req.cookies.get('acqe_user')?.value;
  if (!rawUser) return null;

  try {
    const parsed = JSON.parse(decodeURIComponent(rawUser)) as Partial<ServerCommunityUser>;
    const id = typeof parsed.id === 'string' ? parsed.id.trim() : '';
    if (!id) return null;

    const known = KNOWN_AUTHORS.get(id);
    if (known) {
      return {
        id: known.id,
        name: known.name,
        avatar: known.avatar,
        role: known.role === 'learner' ? 'learner' : 'manager',
        communityRole: known.role,
        title: known.title,
        batchId: known.batchId,
      };
    }

    // Registered users (reg-*) always receive learner permissions on the server.
    if (!id.startsWith('reg-')) return null;

    const name = typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 80) : 'Academy Learner';
    const avatar =
      typeof parsed.avatar === 'string' && parsed.avatar.trim()
        ? parsed.avatar.trim().slice(0, 4).toUpperCase()
        : name.slice(0, 2).toUpperCase();

    return {
      id,
      name,
      avatar,
      role: 'learner',
      communityRole: 'learner',
      title: 'Learner',
    };
  } catch {
    return null;
  }
}

export function canDeletePost(user: ServerCommunityUser, post: CommunityPost): boolean {
  return user.communityRole === 'admin' || post.authorId === user.id;
}

export function canDeleteComment(user: ServerCommunityUser, comment: CommunityComment): boolean {
  return user.communityRole === 'admin' || comment.authorId === user.id;
}

export function canPinOrLock(user: ServerCommunityUser): boolean {
  return user.communityRole === 'manager' || user.communityRole === 'admin';
}

export function canAcceptAnswer(user: ServerCommunityUser, post: CommunityPost): boolean {
  return user.communityRole === 'admin' || user.communityRole === 'manager' || post.authorId === user.id;
}
