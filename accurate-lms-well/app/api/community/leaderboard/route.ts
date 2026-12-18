import { NextRequest, NextResponse } from 'next/server';
import { COMMUNITY_CONFIG } from '../../../lib/community-config';
import { getServerCommunityUser } from '../../../lib/community-auth';
import { readServerStore } from '../../../lib/community-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const user = getServerCommunityUser(req);
  if (!user) return NextResponse.json({ error: 'Sign in to view the leaderboard.' }, { status: 401 });

  const store = await readServerStore();
  const scores = new Map<string, number>();
  const add = (id: string, points: number) => scores.set(id, (scores.get(id) ?? 0) + points);
  store.posts.forEach((post) => add(post.authorId, COMMUNITY_CONFIG.postPoints));
  store.comments.forEach((comment) => {
    const parent = store.posts.find((post) => post.id === comment.postId);
    if (parent?.isQuestion && !comment.parentId && !comment.deleted) {
      add(comment.authorId, COMMUNITY_CONFIG.doubtAnswerPoints);
    }
  });
  store.likes.forEach((like) => {
    if (like.targetType !== 'post') return;
    const post = store.posts.find((item) => item.id === like.targetId);
    if (post && post.authorId !== like.userId) add(post.authorId, COMMUNITY_CONFIG.receivedUpvotePoints);
  });

  const ranked = [...scores.entries()]
    .map(([authorId, points]) => ({ authorId, points }))
    .sort((a, b) => b.points - a.points || a.authorId.localeCompare(b.authorId))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
  return NextResponse.json({
    entries: ranked.slice(0, COMMUNITY_CONFIG.leaderboardSize),
    currentUser: ranked.find((entry) => entry.authorId === user.id) ?? { authorId: user.id, points: 0, rank: 0 },
  }, { headers: { 'Cache-Control': 'no-store' } });
}
