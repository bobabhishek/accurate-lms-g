import { NextRequest, NextResponse } from 'next/server';
import { courses } from '../../../lib/data';
import type { CommunityCategory, CommunityPost } from '../../../lib/community';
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
    return NextResponse.json({ error: 'Sign in before posting to the community.' }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const category: CommunityCategory = payload.category === 'topic' ? 'topic' : 'general';
  const title = cleanCommunityText(typeof payload.title === 'string' ? payload.title : '', 140);
  const body = cleanCommunityText(typeof payload.body === 'string' ? payload.body : '', 6000);
  const attachments = sanitizeAttachments(payload.attachments);

  if (!title && !body && attachments.length === 0) {
    return NextResponse.json(
      { error: 'Write a message or attach an image/PDF before posting.' },
      { status: 400 },
    );
  }

  // Course and chapter are strictly optional on both tabs.
  const rawCourseId = typeof payload.courseId === 'string' ? payload.courseId.trim() : '';
  const validCourse = rawCourseId ? courses.find((course) => course.id === rawCourseId) : undefined;
  const courseId = validCourse ? validCourse.id : null;

  const rawChapterId = typeof payload.chapterId === 'string' ? payload.chapterId.trim() : '';
  const validChapter =
    validCourse && rawChapterId
      ? validCourse.lessons.find((lesson) => lesson.no === rawChapterId)
      : undefined;
  const chapterId = validChapter ? validChapter.no : null;

  const tags = Array.isArray(payload.tags)
    ? [...new Set(
        payload.tags
          .filter((item): item is string => typeof item === 'string')
          .map((tag) => cleanCommunityText(tag.replace(/^#/, ''), 32).toLowerCase())
          .filter(Boolean),
      )].slice(0, 5)
    : [];

  const isQuestion = typeof payload.isQuestion === 'boolean' ? payload.isQuestion : false;
  const postId = makeCommunityId('post');

  const result = await mutateServerStore((store) => {
    registerAuthorInStore(store, user);
    const post: CommunityPost = {
      id: postId,
      authorId: user.id,
      authorSnapshot: store.authors[user.id],
      category,
      title,
      body,
      courseId,
      chapterId,
      tags,
      attachments,
      isQuestion,
      status: isQuestion ? 'unanswered' : 'open',
      pinned: false,
      locked: false,
      likesCount: 0,
      reactions: {},
      viewsCount: 1,
      createdAt: new Date().toISOString(),
    };
    store.posts.unshift(post);
    return { store, result: { store, postId } };
  });

  return NextResponse.json(result, { status: 201 });
}
