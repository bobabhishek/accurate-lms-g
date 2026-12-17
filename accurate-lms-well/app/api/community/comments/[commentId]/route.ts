import { NextRequest, NextResponse } from 'next/server';
import type { CommunityAttachment } from '../../../../lib/community';
import { canDeleteComment, getServerCommunityUser } from '../../../../lib/community-auth';
import { mutateServerStore, removeAttachmentFiles } from '../../../../lib/community-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function DELETE(
  req: NextRequest,
  context: { params: { commentId: string } },
) {
  const user = getServerCommunityUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in to delete replies.' }, { status: 401 });
  }

  const commentId = decodeURIComponent(context.params.commentId || '');
  const filesToDelete: CommunityAttachment[] = [];

  try {
    const store = await mutateServerStore((current) => {
      const comment = current.comments.find((item) => item.id === commentId);
      if (!comment) {
        throw Object.assign(new Error('Reply not found.'), { status: 404 });
      }
      if (!canDeleteComment(user, comment)) {
        throw Object.assign(
          new Error('You can only delete your own replies. Only admins can delete others’ replies.'),
          { status: 403 },
        );
      }

      filesToDelete.push(...(comment.attachments ?? []));

      const hasReplies = current.comments.some((item) => item.parentId === commentId);
      if (hasReplies) {
        // Keep nested child replies intact with a clean tombstone placeholder.
        comment.deleted = true;
        comment.deletedByRole = user.communityRole === 'admin' && comment.authorId !== user.id ? 'admin' : 'author';
        comment.body =
          comment.deletedByRole === 'admin'
            ? '[Message removed by admin]'
            : '[Message deleted by author]';
        comment.attachments = [];
        comment.isAccepted = false;
      } else {
        current.comments = current.comments.filter((item) => item.id !== commentId);
        current.likes = current.likes.filter(
          (like) => !(like.targetType === 'comment' && like.targetId === commentId),
        );
        current.reports = current.reports.filter(
          (report) => !(report.targetType === 'comment' && report.targetId === commentId),
        );
      }

      return { store: current, result: current };
    });

    await removeAttachmentFiles(filesToDelete);
    return NextResponse.json(store);
  } catch (err) {
    const status = (err as { status?: number })?.status ?? 500;
    const message = err instanceof Error ? err.message : 'Unable to delete reply.';
    return NextResponse.json({ error: message }, { status });
  }
}
