import { NextRequest, NextResponse } from 'next/server';
import { COMMUNITY_REACTION_EMOJIS, type CommunityTargetType } from '../../../lib/community';
import { getServerCommunityUser } from '../../../lib/community-auth';
import { mutateServerStore, registerAuthorInStore } from '../../../lib/community-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ALLOWED_EMOJIS = new Set<string>(COMMUNITY_REACTION_EMOJIS);

export async function POST(req: NextRequest) {
  const user = getServerCommunityUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in to react.' }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const targetType: CommunityTargetType | null =
    payload.targetType === 'post' || payload.targetType === 'comment' ? payload.targetType : null;
  const targetId = typeof payload.targetId === 'string' ? payload.targetId.trim() : '';
  const mode = payload.mode === 'emoji' ? 'emoji' : 'like';
  const emoji = typeof payload.emoji === 'string' ? payload.emoji : '';

  if (!targetType || !targetId) {
    return NextResponse.json({ error: 'Missing reaction target.' }, { status: 400 });
  }
  if (mode === 'emoji' && !ALLOWED_EMOJIS.has(emoji)) {
    return NextResponse.json({ error: 'Unsupported reaction emoji.' }, { status: 400 });
  }

  try {
    const store = await mutateServerStore((current) => {
      registerAuthorInStore(current, user);
      const target =
        targetType === 'post'
          ? current.posts.find((item) => item.id === targetId)
          : current.comments.find((item) => item.id === targetId && !item.deleted);

      if (!target) {
        throw Object.assign(new Error('Target message not found.'), { status: 404 });
      }

      if (mode === 'like') {
        const matchingIndexes = current.likes.flatMap((like, index) =>
          like.userId === user.id && like.targetType === targetType && like.targetId === targetId
            ? [index]
            : [],
        );
        if (matchingIndexes.length > 0) {
          for (const idx of matchingIndexes.reverse()) current.likes.splice(idx, 1);
          if (targetType === 'post') {
            const post = target as (typeof current.posts)[number];
            post.likesCount = Math.max(0, post.likesCount - 1);
          }
        } else {
          current.likes.push({ userId: user.id, targetType, targetId });
          if (targetType === 'post') {
            const post = target as (typeof current.posts)[number];
            post.likesCount += 1;
          }
        }
      } else {
        target.reactions = target.reactions ?? {};
        const list = Array.isArray(target.reactions[emoji]) ? [...target.reactions[emoji]] : [];
        const userIdx = list.indexOf(user.id);
        if (userIdx >= 0) list.splice(userIdx, 1);
        else list.push(user.id);
        if (list.length === 0) delete target.reactions[emoji];
        else target.reactions[emoji] = list;
      }

      return { store: current, result: current };
    });

    return NextResponse.json(store);
  } catch (err) {
    const status = (err as { status?: number })?.status ?? 500;
    const message = err instanceof Error ? err.message : 'Unable to save reaction.';
    return NextResponse.json({ error: message }, { status });
  }
}
