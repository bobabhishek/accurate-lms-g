import { NextRequest, NextResponse } from 'next/server';
import type { CommunityAttachment } from '../../../../lib/community';
import { cleanCommunityText } from '../../../../lib/community-server';
import {
  canAcceptAnswer,
  canDeletePost,
  canPinOrLock,
  getServerCommunityUser,
} from '../../../../lib/community-auth';
import {
  mutateServerStore,
  registerAuthorInStore,
  removeAttachmentFiles,
} from '../../../../lib/community-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function PATCH(
  req: NextRequest,
  context: { params: { postId: string } },
) {
  const user = getServerCommunityUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in to update this discussion.' }, { status: 401 });
  }

  const postId = decodeURIComponent(context.params.postId || '');
  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const action = payload.action;
  if (action !== 'pin' && action !== 'lock' && action !== 'accept' && action !== 'view' && action !== 'edit') {
    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  }

  try {
    const store = await mutateServerStore((current) => {
      registerAuthorInStore(current, user);
      const post = current.posts.find((item) => item.id === postId);
      if (!post) {
        throw Object.assign(new Error('Discussion not found.'), { status: 404 });
      }

      if (action === 'view') {
        post.viewsCount += 1;
        return { store: current, result: current };
      }

      if (action === 'edit') {
        if (post.authorId !== user.id) {
          throw Object.assign(new Error('Only the author can edit this post.'), { status: 403 });
        }
        const title = cleanCommunityText(typeof payload.title === 'string' ? payload.title : '', 140);
        const body = cleanCommunityText(typeof payload.body === 'string' ? payload.body : '', 6000);
        if (!title && !body && post.attachments.length === 0) {
          throw Object.assign(new Error('Add a title, message, or attachment before saving.'), { status: 400 });
        }
        post.title = title;
        post.body = body;
        post.editedAt = new Date().toISOString();
        return { store: current, result: current };
      }

      if (action === 'pin' || action === 'lock') {
        if (!canPinOrLock(user)) {
          throw Object.assign(
            new Error('Only instructors or admins can pin or lock discussions.'),
            { status: 403 },
          );
        }
        if (action === 'pin') post.pinned = !post.pinned;
        else post.locked = !post.locked;
        return { store: current, result: current };
      }

      // action === 'accept'
      if (!canAcceptAnswer(user, post)) {
        throw Object.assign(
          new Error('Only the author, an instructor, or an admin can mark an accepted answer.'),
          { status: 403 },
        );
      }

      const commentId = typeof payload.commentId === 'string' ? payload.commentId : '';
      const targetComment = current.comments.find(
        (comment) => comment.id === commentId && comment.postId === postId && !comment.deleted,
      );
      if (!targetComment) {
        throw Object.assign(new Error('Reply not found in this discussion.'), { status: 404 });
      }

      current.comments = current.comments.map((comment) =>
        comment.postId === postId
          ? { ...comment, isAccepted: comment.id === commentId }
          : comment,
      );
      post.status = 'answered';
      return { store: current, result: current };
    });

    return NextResponse.json(store);
  } catch (err) {
    const status = (err as { status?: number })?.status ?? 500;
    const message = err instanceof Error ? err.message : 'Unable to update discussion.';
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: { postId: string } },
) {
  const user = getServerCommunityUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in to delete content.' }, { status: 401 });
  }

  const postId = decodeURIComponent(context.params.postId || '');
  const filesToDelete: CommunityAttachment[] = [];

  try {
    const store = await mutateServerStore((current) => {
      const post = current.posts.find((item) => item.id === postId);
      if (!post) {
        throw Object.assign(new Error('Post not found.'), { status: 404 });
      }
      if (!canDeletePost(user, post)) {
        throw Object.assign(
          new Error('You can only delete your own posts. Only admins can delete others’ posts.'),
          { status: 403 },
        );
      }

      filesToDelete.push(...(post.attachments ?? []));
      const removedComments = current.comments.filter((comment) => comment.postId === postId);
      removedComments.forEach((comment) => filesToDelete.push(...(comment.attachments ?? [])));
      const removedCommentIds = new Set(removedComments.map((comment) => comment.id));

      current.posts = current.posts.filter((item) => item.id !== postId);
      current.comments = current.comments.filter((comment) => comment.postId !== postId);
      current.likes = current.likes.filter(
        (like) =>
          !(like.targetType === 'post' && like.targetId === postId) &&
          !(like.targetType === 'comment' && removedCommentIds.has(like.targetId)),
      );
      current.reports = current.reports.filter(
        (report) =>
          !(report.targetType === 'post' && report.targetId === postId) &&
          !(report.targetType === 'comment' && removedCommentIds.has(report.targetId)),
      );

      return { store: current, result: current };
    });

    await removeAttachmentFiles(filesToDelete);
    return NextResponse.json(store);
  } catch (err) {
    const status = (err as { status?: number })?.status ?? 500;
    const message = err instanceof Error ? err.message : 'Unable to delete post.';
    return NextResponse.json({ error: message }, { status });
  }
}
