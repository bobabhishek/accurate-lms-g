import fs from 'node:fs/promises';
import path from 'node:path';
import {
  seedCommunityStore,
  type CommunityAttachment,
  type CommunityAuthor,
  type CommunityStore,
} from './community';
import type { ServerCommunityUser } from './community-auth';

const DATA_DIR = path.join(process.cwd(), '.community-data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

let writeQueue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => undefined);
  return next;
}

async function ensureDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

function normalizeStore(parsed: Partial<CommunityStore>): CommunityStore {
  const seed: CommunityStore = JSON.parse(JSON.stringify(seedCommunityStore));
  return {
    posts: Array.isArray(parsed.posts)
      ? parsed.posts.map((post) => ({
          ...post,
          category: post.category === 'general' ? 'general' : 'topic',
          attachments: Array.isArray(post.attachments)
            ? post.attachments.map((att) => ({
                ...att,
                url: `/api/community/files/${encodeURIComponent(att.id)}`,
              }))
            : [],
          reactions: post.reactions && typeof post.reactions === 'object' ? post.reactions : {},
          tags: Array.isArray(post.tags) ? post.tags : [],
          isQuestion: typeof post.isQuestion === 'boolean' ? post.isQuestion : post.category !== 'general',
        }))
      : seed.posts,
    comments: Array.isArray(parsed.comments)
      ? parsed.comments.map((comment) => ({
          ...comment,
          attachments: Array.isArray(comment.attachments)
            ? comment.attachments.map((att) => ({
                ...att,
                url: `/api/community/files/${encodeURIComponent(att.id)}`,
              }))
            : [],
          reactions: comment.reactions && typeof comment.reactions === 'object' ? comment.reactions : {},
        }))
      : seed.comments,
    likes: Array.isArray(parsed.likes) ? parsed.likes : [],
    reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    authors: {
      ...seed.authors,
      ...(parsed.authors && typeof parsed.authors === 'object' ? parsed.authors : {}),
    },
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
  };
}

export async function readServerStore(): Promise<CommunityStore> {
  await ensureDirs();
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    return normalizeStore(JSON.parse(raw) as Partial<CommunityStore>);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      const initial = normalizeStore(seedCommunityStore);
      await fs.writeFile(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    throw err;
  }
}

export async function mutateServerStore<T>(
  mutator: (store: CommunityStore) => Promise<{ store: CommunityStore; result: T }> | { store: CommunityStore; result: T },
): Promise<T> {
  return enqueue(async () => {
    const current = await readServerStore();
    const { store: next, result } = await mutator(current);
    next.updatedAt = new Date().toISOString();
    const tmpPath = `${STORE_PATH}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(next, null, 2), 'utf8');
    await fs.rename(tmpPath, STORE_PATH);
    return result;
  });
}

export function registerAuthorInStore(store: CommunityStore, user: ServerCommunityUser): void {
  const author: CommunityAuthor = {
    id: user.id,
    name: user.name,
    avatar: user.avatar,
    role: user.communityRole,
    title: user.title,
    batchId: user.batchId,
  };
  store.authors[user.id] = author;
}

export function cleanCommunityText(value: string | undefined | null, maxLength: number): string {
  if (!value) return '';
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function makeCommunityId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeAttachments(input: unknown): CommunityAttachment[] {
  if (!Array.isArray(input)) return [];
  const valid: CommunityAttachment[] = [];
  for (const item of input.slice(0, 4)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Partial<CommunityAttachment>;
    if (
      typeof raw.id === 'string' &&
      /^[a-zA-Z0-9._-]+$/.test(raw.id) &&
      typeof raw.name === 'string' &&
      typeof raw.mimeType === 'string' &&
      typeof raw.size === 'number' &&
      (raw.kind === 'image' || raw.kind === 'pdf' || raw.kind === 'file')
    ) {
      valid.push({
        id: raw.id,
        name: cleanCommunityText(raw.name, 140) || 'attachment',
        mimeType: raw.mimeType.slice(0, 120),
        size: Math.max(0, Math.min(raw.size, 15 * 1024 * 1024)),
        kind: raw.kind,
        url: `/api/community/files/${encodeURIComponent(raw.id)}`,
      });
    }
  }
  return valid;
}

export async function removeAttachmentFiles(attachments: CommunityAttachment[]): Promise<void> {
  await Promise.all(
    attachments.map(async (att) => {
      if (!/^[a-zA-Z0-9._-]+$/.test(att.id)) return;
      const target = path.join(UPLOADS_DIR, att.id);
      const metaTarget = `${target}.meta.json`;
      await fs.unlink(target).catch(() => undefined);
      await fs.unlink(metaTarget).catch(() => undefined);
    }),
  );
}
