import { NextRequest, NextResponse } from 'next/server';
import { getCommunityAuthor, type CommunityComment } from '../../../lib/community';
import { getServerCommunityUser } from '../../../lib/community-auth';
import {
  cleanCommunityText,
  makeCommunityId,
  mutateServerStore,
  registerAuthorInStore,
  sanitizeAttachments,
} from '../../../lib/community-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const user = getServerCommunityUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in before replying.' }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const postId = typeof payload.postId === 'string' ? payload.postId.trim() : '';
  const body = cleanCommunityText(typeof payload.body === 'string' ? payload.body : '', 3000);
  const parentId = typeof payload.parentId === 'string' && payload.parentId.trim() ? payload.parentId.trim() : null;
  const attachments = sanitizeAttachments(payload.attachments);

  if (!postId || (!body && attachments.length === 0)) {
    return NextResponse.json(
      { error: 'Write a reply or attach an image/PDF before submitting.' },
      { status: 400 },
    );
  }

  try {
    const store = await mutateServerStore((current) => {
      registerAuthorInStore(current, user);
      const post = current.posts.find((item) => item.id === postId);
      if (!post) {
        throw Object.assign(new Error('This discussion could not be found.'), { status: 404 });
      }
      if (post.locked && user.communityRole !== 'admin') {
        throw Object.assign(new Error('Replies are locked on this discussion.'), { status: 403 });
      }

      let replyToPreview: CommunityComment['replyToPreview'] = null;
      if (parentId) {
        const parent = current.comments.find((c) => c.id === parentId && c.postId === postId);
        if (!parent) {
          throw Object.assign(new Error('Parent message not found.'), { status: 404 });
        }
        const parentAuthor = getCommunityAuthor(parent.authorId, current.authors, parent.authorSnapshot);
        replyToPreview = {
          authorName: parentAuthor.name,
          snippet: parent.deleted
            ? '[Message removed]'
            : (parent.body || parent.attachments[0]?.name || 'Attachment').slice(0, 90),
        };
      }

      const comment: CommunityComment = {
        id: makeCommunityId('comment'),
        postId,
        authorId: user.id,
        authorSnapshot: current.authors[user.id],
        body,
        attachments,
        parentId,
        replyToPreview,
        isAccepted: false,
        reactions: {},
        createdAt: new Date().toISOString(),
      };
      current.comments.push(comment);
      return { store: current, result: current };
    });

    return NextResponse.json(store, { status: 201 });
  } catch (err) {
    const status = (err as { status?: number })?.status ?? 500;
    const message = err instanceof Error ? err.message : 'Your reply could not be posted.';
    return NextResponse.json({ error: message }, { status });
  }
}
