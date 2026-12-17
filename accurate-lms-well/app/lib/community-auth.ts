import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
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
  role: CommunityRole;
  communityRole: CommunityRole;
  title: string;
  batchId?: string;
};

const KNOWN_AUTHORS = new Map<string, CommunityAuthor>(
  communityAuthors.map((author) => [author.id, author]),
);

const SECRET_PATH = path.join(process.cwd(), '.lms-data', '.session-secret');
const STORE_PATH = path.join(process.cwd(), '.lms-data', 'store.json');
let cachedSyncSecret: string | null = null;

function getSyncSessionSecret(): string | null {
  if (process.env.LMS_SESSION_SECRET) return process.env.LMS_SESSION_SECRET;
  if (cachedSyncSecret) return cachedSyncSecret;
  try {
    const val = fs.readFileSync(SECRET_PATH, 'utf8').trim();
    if (val.length >= 32) {
      cachedSyncSecret = val;
      return val;
    }
  } catch {
    return null;
  }
  return null;
}

function verifyTokenSync(token: string | undefined): { sub: string; role: CommunityRole } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const secret = getSyncSessionSecret();
  if (!secret) return null;

  try {
    const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      (payload.role !== 'learner' && payload.role !== 'tutor' && payload.role !== 'admin') ||
      typeof payload.exp !== 'number' ||
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return { sub: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

function findRegisteredUserSync(userId: string): { id: string; name: string; avatar: string } | null {
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as {
      registeredUsers?: Array<{ id: string; name: string; avatar: string }>;
    };
    const found = parsed.registeredUsers?.find((u) => u.id === userId);
    return found ?? null;
  } catch {
    return null;
  }
}

export function getServerCommunityUser(req: NextRequest): ServerCommunityUser | null {
  const token = req.cookies.get('acqe_auth_token')?.value;
  const verified = verifyTokenSync(token);
  if (!verified) {
    return null;
  }

  const known = KNOWN_AUTHORS.get(verified.sub);
  if (known) {
    return {
      id: known.id,
      name: known.name,
      avatar: known.avatar,
      role: known.role,
      communityRole: known.role,
      title: known.title,
      batchId: known.batchId,
    };
  }

  // Registered users (reg-*) always receive learner permissions on the server.
  if (!verified.sub.startsWith('reg-')) return null;

  const regUser = findRegisteredUserSync(verified.sub);
  const name = regUser?.name?.trim() ? regUser.name.trim().slice(0, 80) : 'Academy Learner';
  const avatar = regUser?.avatar?.trim()
    ? regUser.avatar.trim().slice(0, 4).toUpperCase()
    : name.slice(0, 2).toUpperCase();

  return {
    id: verified.sub,
    name,
    avatar,
    role: 'learner',
    communityRole: 'learner',
    title: 'Learner',
  };
}

export function canDeletePost(user: ServerCommunityUser, post: CommunityPost): boolean {
  return user.communityRole === 'admin' || post.authorId === user.id;
}

export function canDeleteComment(user: ServerCommunityUser, comment: CommunityComment): boolean {
  return user.communityRole === 'admin' || comment.authorId === user.id;
}

export function canPinOrLock(user: ServerCommunityUser): boolean {
  return user.communityRole === 'admin';
}

export function canAcceptAnswer(user: ServerCommunityUser, post: CommunityPost): boolean {
  return user.communityRole === 'admin' || post.authorId === user.id;
}
