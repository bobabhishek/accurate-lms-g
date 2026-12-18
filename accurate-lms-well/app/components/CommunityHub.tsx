'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  Flag,
  FolderOpen,
  Hash,
  Heart,
  Image as ImageIcon,
  Lock,
  Menu,
  MessageCircle,
  MessageSquarePlus,
  MoreHorizontal,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { ClipboardEvent, DragEvent, FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DashboardShell from './DashboardShell';
import {
  AttachmentComposerBar,
  AttachmentGallery,
  AttachmentPreviewModal,
  type PreviewTarget,
} from './CommunityMedia';
import { useAuth } from '../lib/auth-context';
import { courses, trainingBatches } from '../lib/data';
import {
  apiAddComment,
  apiCreatePost,
  apiDeleteComment,
  apiDeletePost,
  apiReportContent,
  apiToggleReaction,
  apiUpdatePost,
  COMMUNITY_REACTION_EMOJIS,
  fetchCommunityStore,
  formatFileSize,
  getChapterLabel,
  getCommunityAuthor,
  getCourseLabel,
  uploadCommunityFiles,
  type CommunityAttachment,
  type CommunityCategory,
  type CommunityComment,
  type CommunityPost,
  type CommunityRole,
  type CommunityStore,
  type CommunityTargetType,
  fetchCommunityLeaderboard,
} from '../lib/community';
import { COMMUNITY_CONFIG } from '../lib/community-config';

type ChannelTab = 'all' | 'general' | 'topic' | 'media';
type SortTab = 'latest' | 'trending' | 'unanswered';
type FeedFilter = 'all' | 'batch' | 'unanswered' | 'mine';
type CommunitySection = 'questions' | 'feed' | 'leaderboard';

const panelClass =
  'rounded-2xl border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(20,22,26,0.025)]';
const monoClass = 'font-mono text-[10px] tracking-[0.04em]';

function timeAgo(value: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d ago`;
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function RoleAvatar({
  authorId,
  authors,
  snapshot,
  compact = false,
}: {
  authorId: string;
  authors?: CommunityStore['authors'];
  snapshot?: CommunityPost['authorSnapshot'];
  compact?: boolean;
}) {
  const author = getCommunityAuthor(authorId, authors, snapshot);
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-xl border font-semibold ${
        author.role === 'admin'
          ? 'border-rose-200 bg-rose-50 text-[#B42318]'
          : author.role === 'manager'
          ? 'border-slate-300 bg-[#F5F6F8] text-[#14161A]'
          : 'border-slate-200/90 bg-[#F5F6F8] text-[#14161A]'
      } ${compact ? 'h-9 w-9 text-[11px]' : 'h-10 w-10 text-xs'}`}
      aria-label={`${author.name}, ${author.role}`}
    >
      {author.avatar}
    </div>
  );
}

function RoleTag({ role }: { role: CommunityRole | string }) {
  if (role === 'admin') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 ${monoClass} uppercase text-[#B42318]`}
      >
        <ShieldAlert className="h-2.5 w-2.5" />
        admin
      </span>
    );
  }
  if (role === 'manager') {
    return (
      <span
        className={`rounded-md border border-slate-300 bg-[#F5F6F8] px-1.5 py-0.5 ${monoClass} uppercase text-[#4E5563]`}
      >
        instructor
      </span>
    );
  }
  return (
    <span
      className={`rounded-md border border-slate-200/70 bg-white px-1.5 py-0.5 ${monoClass} uppercase text-[#687080]`}
    >
      learner
    </span>
  );
}

function CategoryBadge({ category }: { category: CommunityCategory }) {
  return category === 'general' ? (
    <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-800">
      General Chat
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#F8F9FA] px-2 py-0.5 text-[10px] font-medium text-[#4E5563]">
      Topic / Course
    </span>
  );
}

function StatusChip({ post }: { post: CommunityPost }) {
  if (!post.isQuestion && post.status === 'open') return null;
  return post.status === 'answered' ? (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-[#16803C]">
      <CheckCircle2 className="h-3 w-3" /> Answered
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-[#B42318]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#B42318]" /> Question
    </span>
  );
}

function ReactionBar({
  reactions,
  currentUserId,
  onToggleEmoji,
}: {
  reactions?: Record<string, string[]>;
  currentUserId: string;
  onToggleEmoji: (emoji: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {COMMUNITY_REACTION_EMOJIS.map((emoji) => {
        const users = reactions?.[emoji] ?? [];
        const active = users.includes(currentUserId);
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => onToggleEmoji(emoji)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
              active
                ? 'border-rose-200 bg-rose-50 font-semibold text-[#B42318]'
                : 'border-slate-200/80 bg-[#F8F9FA] text-[#4E5563] hover:border-slate-300 hover:bg-white'
            }`}
          >
            <span>{emoji}</span>
            {users.length > 0 && <span className="font-mono text-[10px]">{users.length}</span>}
          </button>
        );
      })}
    </div>
  );
}

function CommunityLoading() {
  return (
    <div
      className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-8 lg:px-10"
      aria-label="Loading community"
      aria-busy="true"
    >
      <div className={`${panelClass} h-36 shimmer`} />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="hidden h-[460px] rounded-2xl shimmer lg:col-span-3 lg:block" />
        <div className="space-y-4 lg:col-span-6">
          {[1, 2, 3].map((item) => (
            <div key={item} className={`${panelClass} h-44 shimmer`} />
          ))}
        </div>
        <div className="hidden h-[460px] rounded-2xl shimmer lg:col-span-3 lg:block" />
      </div>
    </div>
  );
}

function LeaderboardPanel({
  data,
  authors,
  currentUserId,
}: {
  data: Awaited<ReturnType<typeof fetchCommunityLeaderboard>> | null;
  authors?: CommunityStore['authors'];
  currentUserId: string;
}) {
  if (!data) return <p className="mt-3 text-xs text-[#687080]">Loading points…</p>;
  return (
    <div className="mt-3 space-y-3">
      {data.entries.map((entry) => {
        const author = getCommunityAuthor(entry.authorId, authors);
        return <div key={entry.authorId} className="flex min-w-0 items-center gap-2.5">
          <RoleAvatar authorId={entry.authorId} authors={authors} compact />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#14161A]">{author.name}</p>
            <p className="text-[10px] text-[#687080]">Rank #{entry.rank}</p>
          </div>
          <span className={`${monoClass} shrink-0 text-[#687080]`}>{entry.points} pts</span>
        </div>;
      })}
      {data.entries.length === 0 && <p className="text-xs text-[#687080]">No contributors yet.</p>}
      {data.currentUser && !data.entries.some((entry) => entry.authorId === currentUserId) && <div className="border-t border-slate-100 pt-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#687080]">Your standing</p>
        <p className="mt-1 text-xs font-semibold text-[#14161A]">{data.currentUser.rank ? `Rank #${data.currentUser.rank}` : 'Unranked'} · {data.currentUser.points} pts</p>
      </div>}
    </div>
  );
}

function CommunityHubInner({ postId }: { postId?: string }) {
  const { role, user, isHydrated } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [store, setStore] = useState<CommunityStore | null>(null);
  const [loadError, setLoadError] = useState('');
  const [syncing, setSyncing] = useState(false);

  const [channelTab, setChannelTab] = useState<ChannelTab>('all');
  const [sortTab, setSortTab] = useState<SortTab>('latest');
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [batch, setBatch] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [selectedTag, setSelectedTag] = useState('');
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<CommunitySection>('feed');
  const [questionTab, setQuestionTab] = useState<'open' | 'answered'>('open');
  const [leaderboard, setLeaderboard] = useState<Awaited<ReturnType<typeof fetchCommunityLeaderboard>> | null>(null);

  // Two-tab Create Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [composerTab, setComposerTab] = useState<CommunityCategory>('general');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftCourse, setDraftCourse] = useState('');
  const [draftChapter, setDraftChapter] = useState('');
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [draftAttachments, setDraftAttachments] = useState<CommunityAttachment[]>([]);
  const [draftIsQuestion, setDraftIsQuestion] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);

  // Inline Quick Chat bar state (General Chat fast send)
  const [quickBody, setQuickBody] = useState('');
  const [quickAttachments, setQuickAttachments] = useState<CommunityAttachment[]>([]);
  const [quickSending, setQuickSending] = useState(false);

  // Modals & notifications
  const [reportTarget, setReportTarget] = useState<{ type: CommunityTargetType; id: string } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget>(null);
  const [notice, setNotice] = useState('');
  const viewedPostRef = useRef<string | null>(null);

  const communityRole: CommunityRole =
    user?.communityRole ?? (role === 'manager' ? 'manager' : 'learner');
  const isAdmin = communityRole === 'admin';
  const isModerator = communityRole === 'manager' || communityRole === 'admin';
  const currentUserId = user?.id ?? '';

  useEffect(() => {
    if (!isHydrated) return;
    if (!role) router.replace('/login?redirect=%2Fcommunity');
  }, [isHydrated, role, router]);

  // Support optional ?compose=topic&courseId=...&chapterId=... deep links
  useEffect(() => {
    if (!searchParams) return;
    const compose = searchParams.get('compose');
    const cId = searchParams.get('courseId') ?? '';
    const chId = searchParams.get('chapterId') ?? '';
    const courseFilter = searchParams.get('course');
    if (courseFilter) setSelectedCourse(courseFilter);
    if (compose === 'general' || compose === 'topic') {
      setComposerTab(compose);
      if (cId) setDraftCourse(cId);
      if (chId) setDraftChapter(chId);
      if (compose === 'topic') setDraftIsQuestion(true);
      setCreateOpen(true);
    }
  }, [searchParams]);

  const loadStore = useCallback(async (showSpinner = false) => {
    if (showSpinner) setSyncing(true);
    try {
      const next = await fetchCommunityStore();
      setStore(next);
      setLoadError('');
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'The community could not be loaded. Please try again.',
      );
    } finally {
      if (showSpinner) setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated || !role) return;
    void loadStore(false);
  }, [isHydrated, role, loadStore]);

  useEffect(() => {
    if (!isHydrated || !role) return;
    void fetchCommunityLeaderboard().then(setLeaderboard).catch(() => setLeaderboard(null));
  }, [isHydrated, role, store?.updatedAt]);

  // Real-time background sync across all users (polling every 6s when visible + on window focus)
  useEffect(() => {
    if (!isHydrated || !role) return;
    const tick = () => {
      if (document.visibilityState === 'visible') {
        void loadStore(false);
      }
    };
    const interval = window.setInterval(tick, 6000);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
    };
  }, [isHydrated, role, loadStore]);

  // Increment view count once when opening a post detail page
  useEffect(() => {
    if (!postId || !isHydrated || !role || viewedPostRef.current === postId) return;
    viewedPostRef.current = postId;
    void apiUpdatePost(postId, { action: 'view' })
      .then((next) => setStore(next))
      .catch(() => undefined);
  }, [postId, isHydrated, role]);

  useEffect(() => {
    if (!createOpen && !mobileFiltersOpen && !reportTarget && !previewTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCreateOpen(false);
        setMobileFiltersOpen(false);
        setReportTarget(null);
        setPreviewTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createOpen, mobileFiltersOpen, reportTarget, previewTarget]);

  const authorsMap = store?.authors;
  const posts = store?.posts ?? [];
  const comments = store?.comments ?? [];
  const currentAuthor = user ? getCommunityAuthor(user.id, authorsMap) : null;
  const myBatchId = currentAuthor?.batchId;

  const detailPost = postId ? posts.find((post) => post.id === postId) : undefined;
  const detailComments = detailPost
    ? comments.filter((comment) => comment.postId === detailPost.id)
    : [];

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    posts.forEach((post) =>
      post.tags.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1)),
    );
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [posts]);

  const visiblePosts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    let result = [...posts].filter((post) => {
      const author = getCommunityAuthor(post.authorId, authorsMap, post.authorSnapshot);
      if (channelTab === 'general' && post.category !== 'general') return false;
      if (channelTab === 'topic' && post.category !== 'topic') return false;
      if (filter === 'unanswered' && post.status !== 'unanswered') return false;
      if (filter === 'mine' && post.authorId !== currentUserId) return false;
      if (filter === 'batch' && (!myBatchId || author.batchId !== myBatchId)) return false;
      if (batch !== 'all' && author.batchId !== batch && post.authorId !== currentUserId) return false;
      if (selectedCourse !== 'all' && post.courseId !== selectedCourse) return false;
      if (selectedTag && !post.tags.includes(selectedTag)) return false;
      if (
        needle &&
        !`${post.title} ${post.body} ${post.tags.join(' ')} ${author.name}`
          .toLowerCase()
          .includes(needle)
      ) {
        return false;
      }
      return true;
    });
    if (sortTab === 'unanswered') result = result.filter((post) => post.status === 'unanswered');
    if (sortTab === 'trending') {
      result.sort(
        (a, b) =>
          b.likesCount + b.viewsCount / 20 - (a.likesCount + a.viewsCount / 20),
      );
    } else {
      result.sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }
    return result;
  }, [
    posts,
    authorsMap,
    channelTab,
    filter,
    currentUserId,
    myBatchId,
    batch,
    selectedCourse,
    selectedTag,
    search,
    sortTab,
  ]);

  // Aggregate all shared images/PDFs/files for the Media Vault tab
  const mediaVaultItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const items: {
      attachment: CommunityAttachment;
      postId: string;
      postTitle: string;
      authorName: string;
      createdAt: string;
      source: 'post' | 'reply';
    }[] = [];

    posts.forEach((post) => {
      const author = getCommunityAuthor(post.authorId, authorsMap, post.authorSnapshot);
      (post.attachments ?? []).forEach((att) => {
        items.push({
          attachment: att,
          postId: post.id,
          postTitle: post.title || post.body.slice(0, 60) || 'General chat post',
          authorName: author.name,
          createdAt: post.createdAt,
          source: 'post',
        });
      });
    });

    comments.forEach((comment) => {
      if (comment.deleted) return;
      const author = getCommunityAuthor(comment.authorId, authorsMap, comment.authorSnapshot);
      const parentPost = posts.find((p) => p.id === comment.postId);
      (comment.attachments ?? []).forEach((att) => {
        items.push({
          attachment: att,
          postId: comment.postId,
          postTitle: parentPost?.title || parentPost?.body.slice(0, 60) || 'Discussion reply',
          authorName: author.name,
          createdAt: comment.createdAt,
          source: 'reply',
        });
      });
    });

    return items
      .filter((item) =>
        needle
          ? `${item.attachment.name} ${item.authorName} ${item.postTitle}`
              .toLowerCase()
              .includes(needle)
          : true,
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [posts, comments, authorsMap, search]);

  const generalCount = posts.filter((post) => post.category === 'general').length;
  const topicCount = posts.filter((post) => post.category === 'topic').length;
  const unansweredCount = posts.filter((post) => post.status === 'unanswered').length;
  const pinnedPosts = posts.filter((post) => post.pinned).slice(0, 3);

  const contributorCounts = new Map<string, number>();
  comments
    .filter((c) => !c.deleted)
    .forEach((comment) =>
      contributorCounts.set(comment.authorId, (contributorCounts.get(comment.authorId) ?? 0) + 1),
    );
  posts.forEach((post) =>
    contributorCounts.set(post.authorId, (contributorCounts.get(post.authorId) ?? 0) + 1),
  );
  const contributors = [...contributorCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

  function openCreate(defaultCategory: CommunityCategory = 'general') {
    setNotice('');
    setComposerTab(defaultCategory);
    setDraftIsQuestion(defaultCategory === 'topic');
    setCreateOpen(true);
  }

  async function submitQuickGeneralChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    if (!quickBody.trim() && quickAttachments.length === 0) {
      setNotice('Type a message or attach an image/PDF to send to General Chat.');
      return;
    }
    setQuickSending(true);
    try {
      const { store: next } = await apiCreatePost({
        category: 'general',
        body: quickBody,
        attachments: quickAttachments,
        isQuestion: false,
      });
      setStore(next);
      setQuickBody('');
      setQuickAttachments([]);
      setNotice('');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Message could not be sent.');
    } finally {
      setQuickSending(false);
    }
  }

  async function submitCreatePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    if (!draftTitle.trim() && !draftBody.trim() && draftAttachments.length === 0) {
      setNotice('Write a message, headline, or attach an image/PDF before publishing.');
      return;
    }
    setSubmittingPost(true);
    try {
      const { store: next, postId: createdId } = await apiCreatePost({
        category: composerTab,
        title: draftTitle,
        body: draftBody,
        courseId: composerTab === 'topic' ? draftCourse || null : null,
        chapterId: composerTab === 'topic' ? draftChapter || null : null,
        tags: draftTags,
        attachments: draftAttachments,
        isQuestion: composerTab === 'topic' ? draftIsQuestion : false,
      });
      setStore(next);
      setCreateOpen(false);
      setDraftTitle('');
      setDraftBody('');
      setDraftCourse('');
      setDraftChapter('');
      setDraftTags([]);
      setTagInput('');
      setDraftAttachments([]);
      setNotice('');
      router.push(`/community/${createdId}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Your post could not be published.');
    } finally {
      setSubmittingPost(false);
    }
  }

  async function handleDeletePost(targetPost: CommunityPost) {
    const canDelete = targetPost.authorId === currentUserId || isAdmin;
    if (!canDelete) return;
    const isAdminOverride = isAdmin && targetPost.authorId !== currentUserId;
    const confirmed = window.confirm(
      isAdminOverride
        ? 'Admin action: permanently delete this user’s post, its replies, and attached files?'
        : 'Delete your post and all its replies?',
    );
    if (!confirmed) return;

    try {
      const next = await apiDeletePost(targetPost.id);
      setStore(next);
      setNotice('');
      if (postId === targetPost.id) router.push('/community');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not delete post.');
    }
  }

  async function handleDeleteComment(comment: CommunityComment) {
    const canDelete = !comment.deleted && (comment.authorId === currentUserId || isAdmin);
    if (!canDelete) return;
    const isAdminOverride = isAdmin && comment.authorId !== currentUserId;
    const confirmed = window.confirm(
      isAdminOverride
        ? 'Admin action: delete this user’s reply?'
        : 'Delete your reply?',
    );
    if (!confirmed) return;

    try {
      const next = await apiDeleteComment(comment.id);
      setStore(next);
      setNotice('');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not delete reply.');
    }
  }

  async function handleAcceptAnswer(targetPostId: string, commentId: string) {
    try {
      const next = await apiUpdatePost(targetPostId, { action: 'accept', commentId });
      setStore(next);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not accept this answer.');
    }
  }

  async function handleReaction(
    targetType: CommunityTargetType,
    targetId: string,
    mode: 'like' | 'emoji',
    emoji?: string,
  ) {
    if (!user) return;
    try {
      const next = await apiToggleReaction({ targetType, targetId, mode, emoji });
      setStore(next);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to save reaction.');
    }
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reportTarget || !user) return;
    try {
      const next = await apiReportContent({
        targetType: reportTarget.type,
        targetId: reportTarget.id,
        reason: reportReason,
      });
      setStore(next);
      setReportTarget(null);
      setReportReason('');
      setNotice('Thanks. The report has been logged for community admins.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The report could not be submitted.');
    }
  }

  function renderSidebarFilters() {
    const items: { id: FeedFilter; label: string; icon: React.ReactNode; count?: number }[] = [
      { id: 'all', label: 'All posts', icon: <MessageCircle className="h-4 w-4" />, count: posts.length },
      { id: 'batch', label: 'My batch', icon: <Users className="h-4 w-4" /> },
      { id: 'unanswered', label: 'Unanswered Q&A', icon: <Sparkles className="h-4 w-4" />, count: unansweredCount },
      { id: 'mine', label: 'My posts', icon: <Bookmark className="h-4 w-4" /> },
    ];
    return (
      <>
        <div>
          <p className={`${monoClass} mb-2 px-2 uppercase text-[#687080]`}>Browse</p>
          <div className="space-y-1">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setFilter(item.id);
                  setPage(1);
                  setMobileFiltersOpen(false);
                }}
                className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-xs transition-colors ${
                  filter === item.id
                    ? 'bg-[#F5F6F8] font-semibold text-[#14161A]'
                    : 'text-[#4E5563] hover:bg-[#F8F9FA]'
                }`}
                aria-pressed={filter === item.id}
              >
                <span className={filter === item.id ? 'text-[#B42318]' : 'text-[#687080]'}>
                  {item.icon}
                </span>
                <span className="flex-1">{item.label}</span>
                {item.count !== undefined && (
                  <span className={`${monoClass} text-[#687080]`}>{item.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>
        <div className="border-t border-slate-100 pt-3">
          <p className={`${monoClass} mb-2 px-2 uppercase text-[#687080]`}>Optional Course Topics</p>
          <div className="max-h-52 space-y-1 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedCourse('all');
                setMobileFiltersOpen(false);
              }}
              className={`w-full rounded-lg px-2.5 py-2 text-left text-xs ${
                selectedCourse === 'all'
                  ? 'bg-[#F5F6F8] font-semibold text-[#14161A]'
                  : 'text-[#4E5563] hover:bg-[#F8F9FA]'
              }`}
            >
              All topics &amp; general
            </button>
            {courses.map((course) => (
              <div key={course.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCourse(selectedCourse === course.id ? 'all' : course.id);
                    setMobileFiltersOpen(false);
                  }}
                  className={`w-full rounded-lg px-2.5 py-2 text-left text-xs ${
                    selectedCourse === course.id
                      ? 'bg-[#F5F6F8] font-semibold text-[#14161A]'
                      : 'text-[#4E5563] hover:bg-[#F8F9FA]'
                  }`}
                >
                  {course.shortTitle}
                </button>
                {selectedCourse === course.id && (
                  <div className="ml-2 border-l border-slate-200 pl-2">
                    {course.lessons.map((lesson) => (
                      <button
                        key={lesson.no}
                        type="button"
                        onClick={() => {
                          setSearch(lesson.title);
                          setMobileFiltersOpen(false);
                        }}
                        className="block w-full truncate rounded px-2 py-1.5 text-left text-[11px] text-[#687080] hover:bg-[#F8F9FA] hover:text-[#14161A]"
                      >
                        Ch. {lesson.no} · {lesson.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-slate-100 pt-3">
          <p className={`${monoClass} mb-2 px-2 uppercase text-[#687080]`}>Popular tags</p>
          <div className="flex flex-wrap gap-1.5 px-1">
            {allTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setSelectedTag(selectedTag === tag ? '' : tag);
                  setMobileFiltersOpen(false);
                }}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 ${monoClass} ${
                  selectedTag === tag
                    ? 'border-rose-200 bg-rose-50 text-[#B42318]'
                    : 'border-slate-200/80 bg-white text-[#687080] hover:text-[#14161A]'
                }`}
              >
                <Hash className="h-3 w-3" />
                {tag}
                <span>{count}</span>
              </button>
            ))}
          </div>
        </div>
      </>
    );
  }

  if (!isHydrated || !role) return <CommunityLoading />;
  if (!store && !loadError) {
    return (
      <DashboardShell role={role}>
        <CommunityLoading />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell role={role}>
      <main
        className={`mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-8 sm:py-7 lg:flex lg:min-h-0 lg:flex-col lg:px-10 ${
          !postId
            ? role === 'manager'
              ? 'lg:h-[calc(100dvh-178px)]'
              : 'lg:h-[calc(100dvh-132px)]'
            : ''
        }`}
        aria-label="Accurate Academy Community"
      >
        {notice && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-[#8F1D16]"
          >
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <section
          className={`${panelClass} flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between`}
        >
          <div className="min-w-0">
            <div className={`${monoClass} mb-2 flex flex-wrap items-center gap-2 uppercase text-[#687080]`}>
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              <span>Shared LMS Community</span>
              <span className="text-slate-300">·</span>
              <span>Role:</span>
              <RoleTag role={communityRole} />
              <span className="text-slate-300">·</span>
              <span className="text-[#4E5563]">
                {isAdmin
                  ? 'Full admin moderation (can delete any message)'
                  : 'You can delete your own posts & replies'}
              </span>
            </div>
            <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-[#14161A] sm:text-[32px]">
              Community <span className="text-[#B42318]">Chat &amp; Forum</span>
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={COMMUNITY_CONFIG.coursesRoute}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#14161A] hover:border-[#B42318]"
            >
              {COMMUNITY_CONFIG.coursesLabel}
            </Link>
            <button
              type="button"
              onClick={() => void loadStore(true)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-[#F5F6F8] px-3 text-xs font-medium text-[#4E5563] hover:bg-white hover:text-[#14161A]"
              title="Refresh shared community feed"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin text-[#B42318]' : ''}`} />
              <span>Sync</span>
            </button>
            <label className="relative">
              <span className="sr-only">Filter discussions by batch</span>
              <select
                value={batch}
                onChange={(event) => {
                  setBatch(event.target.value);
                  setPage(1);
                }}
                className="h-10 appearance-none rounded-lg border border-slate-200/90 bg-[#F5F6F8] pl-3 pr-9 text-xs font-medium text-[#14161A] outline-none focus:border-[#B42318]"
              >
                <option value="all">All batches ({posts.length})</option>
                {trainingBatches.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} · {item.mode}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-[#687080]" />
            </label>
            <button
              type="button"
              onClick={() => openCreate(channelTab === 'topic' ? 'topic' : 'general')}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#14161A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#B42318] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318]"
            >
              <Plus className="h-4 w-4" />
              New post / chat
            </button>
          </div>
        </section>

        {loadError ? (
          <section className={`${panelClass} p-8 text-center`} role="alert">
            <p className="font-semibold">Community unavailable</p>
            <p className="mt-1 text-sm text-[#687080]">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadStore(true)}
              className="mt-4 rounded-lg bg-[#14161A] px-4 py-2 text-xs font-semibold text-white"
            >
              Try again
            </button>
          </section>
        ) : !store ? (
          <CommunityLoading />
        ) : postId ? (
          <DetailView
            post={detailPost}
            comments={detailComments}
            authors={authorsMap}
            currentUserId={currentUserId}
            isAdmin={isAdmin}
            isModerator={isModerator}
            likes={store.likes}
            locked={Boolean(detailPost?.locked)}
            onBack={() => router.push('/community')}
            onStoreChange={setStore}
            onReaction={(targetType, targetId, mode, emoji) =>
              void handleReaction(targetType, targetId, mode, emoji)
            }
            onReport={(type, id) => {
              setReportReason('');
              setReportTarget({ type, id });
            }}
            onAccept={(commentId) => {
              if (!postId) return;
              void handleAcceptAnswer(postId, commentId);
            }}
            onModerate={async (action) => {
              if (!postId || !isModerator) return;
              try {
                const next = await apiUpdatePost(postId, { action });
                setStore(next);
              } catch (error) {
                setNotice(error instanceof Error ? error.message : 'Action failed.');
              }
            }}
            onDeletePost={handleDeletePost}
            onDeleteComment={handleDeleteComment}
            onPreview={setPreviewTarget}
            onError={setNotice}
          />
        ) : (
          <>
          <nav className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1 lg:hidden" aria-label="Community sections">
            {(['questions', 'feed', 'leaderboard'] as CommunitySection[]).map((section) => (
              <button key={section} type="button" onClick={() => setMobileSection(section)} aria-pressed={mobileSection === section} className={`min-h-11 rounded-lg px-2 text-xs font-semibold ${mobileSection === section ? 'bg-[#14161A] text-white' : 'text-[#4E5563]'}`}>
                {section === 'questions' ? COMMUNITY_CONFIG.questionsLabel : section === 'feed' ? COMMUNITY_CONFIG.feedLabel : COMMUNITY_CONFIG.leaderboardLabel}
              </button>
            ))}
          </nav>
          {mobileSection === 'questions' && (
            <section className={`${panelClass} p-4 lg:hidden`} aria-label={COMMUNITY_CONFIG.questionsLabel}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{COMMUNITY_CONFIG.questionsLabel}</h2>
                <button type="button" onClick={() => { openCreate('topic'); setDraftIsQuestion(true); }} className="min-h-11 rounded-lg bg-[#14161A] px-3 text-xs font-semibold text-white">Ask a doubt</button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(['open', 'answered'] as const).map((tab) => <button key={tab} type="button" onClick={() => setQuestionTab(tab)} aria-pressed={questionTab === tab} className={`min-h-11 rounded-lg border text-xs font-semibold capitalize ${questionTab === tab ? 'border-[#B42318] bg-rose-50 text-[#B42318]' : 'border-slate-200 text-[#4E5563]'}`}>{tab}</button>)}
              </div>
              <div className="mt-3 space-y-2">
                {posts.filter((post) => post.isQuestion && post.status === questionTab).map((post) => <Link key={post.id} href={`/community/${post.id}`} className="block min-h-11 rounded-lg border border-slate-100 p-3 text-sm font-medium text-[#14161A]">{post.title || post.body.slice(0, 100)}</Link>)}
                {!posts.some((post) => post.isQuestion && post.status === questionTab) && <p className="py-8 text-center text-xs text-[#687080]">No {questionTab} doubts yet.</p>}
              </div>
            </section>
          )}
          {mobileSection === 'leaderboard' && (
            <section className={`${panelClass} p-4 lg:hidden`} aria-label={COMMUNITY_CONFIG.leaderboardLabel}>
              <h2 className="text-sm font-semibold">{COMMUNITY_CONFIG.leaderboardLabel}</h2>
              <LeaderboardPanel data={leaderboard} authors={authorsMap} currentUserId={currentUserId} />
            </section>
          )}
          <div className={`grid min-h-0 items-start gap-5 lg:flex-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:items-stretch ${mobileSection !== 'feed' ? 'hidden lg:grid' : ''}`}>
            <aside
              className={`${panelClass} hidden space-y-3 overflow-y-auto p-4 lg:sticky lg:top-2 lg:col-span-3 lg:block lg:h-full lg:min-h-0 lg:self-start`}
              aria-label={COMMUNITY_CONFIG.questionsLabel}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{COMMUNITY_CONFIG.questionsLabel}</h2>
                <button type="button" onClick={() => { openCreate('topic'); setDraftIsQuestion(true); }} className="min-h-11 rounded-lg bg-[#14161A] px-3 text-xs font-semibold text-white">Ask a doubt</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['open', 'answered'] as const).map((tab) => <button key={tab} type="button" onClick={() => setQuestionTab(tab)} aria-pressed={questionTab === tab} className={`min-h-11 rounded-lg border text-xs font-semibold capitalize ${questionTab === tab ? 'border-[#B42318] bg-rose-50 text-[#B42318]' : 'border-slate-200 text-[#4E5563]'}`}>{tab}</button>)}
              </div>
              <div className="space-y-2">
                {posts.filter((post) => post.isQuestion && post.status === questionTab).map((post) => <Link key={post.id} href={`/community/${post.id}`} className="block min-h-11 rounded-lg border border-slate-100 p-3 text-xs font-medium leading-relaxed text-[#14161A]">{post.title || post.body.slice(0, 100)}</Link>)}
                {!posts.some((post) => post.isQuestion && post.status === questionTab) && <p className="py-8 text-center text-xs text-[#687080]">No {questionTab} doubts yet.</p>}
              </div>
            </aside>

            <section
              className="min-w-0 space-y-4 lg:col-span-6 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-1"
              aria-label="Community feed"
            >
              {/* Top Channel Tabs + Search */}
              <div className={`${panelClass} space-y-3.5 p-4`}>
                <div
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F5F6F8] p-1 sm:grid-cols-4"
                  role="tablist"
                  aria-label="Community channels"
                >
                  {(
                    [
                      { id: 'all', label: 'All Feed', count: posts.length },
                      { id: 'general', label: 'General Chat', count: generalCount },
                      { id: 'topic', label: 'Topic / Course', count: topicCount },
                      { id: 'media', label: 'Media & PDFs', count: mediaVaultItems.length },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={channelTab === tab.id}
                      onClick={() => {
                        setChannelTab(tab.id);
                        setPage(1);
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-medium transition-colors ${
                        channelTab === tab.id
                          ? 'bg-white font-semibold text-[#14161A] shadow-sm'
                          : 'text-[#687080] hover:text-[#14161A]'
                      }`}
                    >
                      <span className="truncate">{tab.label}</span>
                      <span className="font-mono text-[10px] text-[#9299A5]">{tab.count}</span>
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <label className="relative min-w-0 flex-1">
                    <span className="sr-only">Search community</span>
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#687080]" />
                    <input
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setPage(1);
                      }}
                      placeholder="Search chats, questions, PDFs, tags, people..."
                      className="h-10 w-full rounded-lg border border-slate-200/90 bg-[#F5F6F8] pl-9 pr-3 text-xs outline-none transition-colors placeholder:text-[#9299A5] focus:border-[#B42318] focus:bg-white"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(true)}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-[#4E5563] lg:hidden"
                    aria-label="Open community filters"
                  >
                    <Menu className="h-4 w-4" />
                  </button>
                </div>

                {channelTab !== 'media' && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      className="inline-flex rounded-lg bg-[#F5F6F8] p-1"
                      role="tablist"
                      aria-label="Sort discussions"
                    >
                      {(
                        [
                          { id: 'latest', label: 'Latest' },
                          { id: 'trending', label: 'Trending' },
                          { id: 'unanswered', label: 'Unanswered' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={sortTab === tab.id}
                          onClick={() => {
                            setSortTab(tab.id);
                            setPage(1);
                          }}
                          className={`rounded-md px-3 py-1.5 text-[11px] font-medium transition-colors ${
                            sortTab === tab.id
                              ? 'bg-white text-[#14161A] shadow-sm'
                              : 'text-[#687080] hover:text-[#14161A]'
                          }`}
                        >
                          {tab.id === 'trending' && (
                            <TrendingUp className="mr-1 inline h-3 w-3" />
                          )}
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    {(selectedTag || selectedCourse !== 'all' || filter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTag('');
                          setSelectedCourse('all');
                          setFilter('all');
                        }}
                        className="text-[11px] font-medium text-[#B42318] hover:underline"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Telegram-style Quick General Chat Bar */}
              {channelTab !== 'media' && (
                <QuickGeneralChatComposer
                  body={quickBody}
                  attachments={quickAttachments}
                  sending={quickSending}
                  onBody={setQuickBody}
                  onAttachments={setQuickAttachments}
                  onSubmit={submitQuickGeneralChat}
                  onOpenTopicModal={() => openCreate('topic')}
                  onError={setNotice}
                />
              )}

              {/* Feed or Media Vault */}
              {channelTab === 'media' ? (
                <div className={`${panelClass} p-4 sm:p-5`}>
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[#14161A]">
                        Shared Media &amp; PDFs Vault
                      </h2>
                      <p className="text-[11px] text-[#687080]">
                        All images, PDFs, and documents posted across General Chat and Topic threads.
                      </p>
                    </div>
                  </div>
                  {mediaVaultItems.length === 0 ? (
                    <div className="rounded-xl bg-[#F8F9FA] px-4 py-10 text-center">
                      <FolderOpen className="mx-auto h-7 w-7 text-[#9299A5]" />
                      <p className="mt-2 text-xs font-semibold text-[#14161A]">
                        No shared files yet
                      </p>
                      <p className="mt-1 text-[11px] text-[#687080]">
                        Attach an image or PDF in any chat post or reply to see it indexed here.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {mediaVaultItems.map((item) => (
                        <div
                          key={`${item.postId}-${item.attachment.id}`}
                          className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-[#F8F9FA] p-3"
                        >
                          {item.attachment.kind === 'image' ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewTarget({ kind: 'image', attachment: item.attachment })
                              }
                              className="mb-2.5 h-36 w-full overflow-hidden rounded-lg border border-slate-200 bg-white"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.attachment.url}
                                alt={item.attachment.name}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ) : (
                            <div className="mb-2.5 flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-[#B42318]">
                                <FileText className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-[#14161A]">
                                  {item.attachment.name}
                                </p>
                                <p className="font-mono text-[10px] uppercase text-[#687080]">
                                  {item.attachment.kind} · {formatFileSize(item.attachment.size)}
                                </p>
                              </div>
                            </div>
                          )}
                          <div>
                            <p className="truncate text-[11px] font-medium text-[#14161A]">
                              {item.attachment.name}
                            </p>
                            <p className="mt-0.5 truncate text-[10px] text-[#687080]">
                              Shared by {item.authorName} · {timeAgo(item.createdAt)}
                            </p>
                            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                              <Link
                                href={`/community/${item.postId}`}
                                className="text-[11px] font-medium text-[#4E5563] hover:text-[#B42318]"
                              >
                                View thread →
                              </Link>
                              <div className="flex items-center gap-1.5">
                                {(item.attachment.kind === 'pdf' ||
                                  item.attachment.kind === 'image') && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewTarget({
                                        kind:
                                          item.attachment.kind === 'image' ? 'image' : 'pdf',
                                        attachment: item.attachment,
                                      })
                                    }
                                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-[#14161A] hover:border-[#B42318]"
                                  >
                                    Preview
                                  </button>
                                )}
                                <a
                                  href={`${item.attachment.url}?download=1`}
                                  download={item.attachment.name}
                                  className="rounded-md bg-[#14161A] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#B42318]"
                                >
                                  Download
                                </a>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : visiblePosts.length === 0 ? (
                <div className={`${panelClass} px-5 py-12 text-center`}>
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F5F6F8] text-[#687080]">
                    <Search className="h-5 w-5" />
                  </div>
                  <h2 className="mt-3 text-sm font-semibold text-[#14161A]">No posts found</h2>
                  <p className="mt-1 text-xs text-[#687080]">
                    Try another search or start a chat message or topic question.
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreate(channelTab === 'topic' ? 'topic' : 'general')}
                    className="mt-4 rounded-lg bg-[#14161A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B42318]"
                  >
                    Create post
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {visiblePosts.slice(0, page * COMMUNITY_CONFIG.pageSize).map((post) => {
                    const postComments = comments.filter((comment) => comment.postId === post.id);
                    const liked = store.likes.some(
                      (like) =>
                        like.userId === currentUserId &&
                        like.targetType === 'post' &&
                        like.targetId === post.id,
                    );
                    const canDelete = post.authorId === currentUserId || isAdmin;
                    return (
                      <PostCard
                        key={post.id}
                        post={post}
                        postComments={postComments}
                        authors={authorsMap}
                        likes={store.likes}
                        liked={liked}
                        currentUserId={currentUserId}
                        isAdmin={isAdmin}
                        isModerator={isModerator}
                        canDelete={canDelete}
                        isAdminOverride={isAdmin && post.authorId !== currentUserId}
                        onStoreChange={setStore}
                        onLike={() => void handleReaction('post', post.id, 'like')}
                        onReaction={(targetType, targetId, mode, emoji) =>
                          void handleReaction(targetType, targetId, mode, emoji)
                        }
                        onReport={(type, id) => {
                          setReportReason('');
                          setReportTarget({ type, id });
                        }}
                        onAccept={(commentId) => void handleAcceptAnswer(post.id, commentId)}
                        onDelete={() => void handleDeletePost(post)}
                        onDeleteComment={handleDeleteComment}
                        onPreview={setPreviewTarget}
                        onError={setNotice}
                      />
                    );
                  })}
                </div>
              )}

              {channelTab !== 'media' && visiblePosts.length > page * COMMUNITY_CONFIG.pageSize && (
                <button
                  type="button"
                  onClick={() => setPage((value) => value + 1)}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200/90 bg-white text-xs font-semibold text-[#4E5563] hover:border-slate-300 hover:text-[#14161A]"
                >
                  Load more posts <ChevronDown className="h-4 w-4" />
                </button>
              )}
            </section>

            <aside
              className="hidden space-y-3 overflow-y-auto lg:sticky lg:top-2 lg:col-span-3 lg:block lg:h-full lg:min-h-0 lg:self-start"
              aria-label={COMMUNITY_CONFIG.leaderboardLabel}
            >
              <section className={`${panelClass} p-4`}>
                <h2 className="text-xs font-semibold text-[#14161A]">{COMMUNITY_CONFIG.leaderboardLabel}</h2>
                <LeaderboardPanel data={leaderboard} authors={authorsMap} currentUserId={currentUserId} />
              </section>

              <details className={`${panelClass} group p-4`}>
                <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
                  <ShieldCheck className="h-4 w-4 text-[#687080]" />
                  <span className="flex-1 text-xs font-semibold text-[#14161A]">Access &amp; moderation</span>
                  <ChevronDown className="h-4 w-4 text-[#687080] transition-transform group-open:rotate-180" />
                </summary>
                <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-[#687080]">
                  <li>• Everyone logged into the LMS sees shared posts, images &amp; PDFs.</li>
                  <li>• Users can delete only their own posts and replies.</li>
                  <li>• Only Admin role users can delete anyone’s messages.</li>
                  <li>• Course &amp; chapter selection is always optional.</li>
                </ul>
              </details>
            </aside>
          </div>
          </>
        )}
      </main>

      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-[70] bg-[#14161A]/30 lg:hidden"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMobileFiltersOpen(false);
          }}
        >
          <section
            className="absolute inset-y-0 left-0 w-[min(88vw,360px)] space-y-5 overflow-y-auto bg-white p-5 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Community filters"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-2 text-[#687080] hover:bg-[#F5F6F8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarFilters()}
          </section>
        </div>
      )}

      {createOpen && (
        <CreatePostModal
          tab={composerTab}
          title={draftTitle}
          body={draftBody}
          courseId={draftCourse}
          chapterId={draftChapter}
          tags={draftTags}
          tagInput={tagInput}
          attachments={draftAttachments}
          isQuestion={draftIsQuestion}
          submitting={submittingPost}
          error={notice}
          onTab={(nextTab) => {
            setComposerTab(nextTab);
            if (nextTab === 'general') setDraftIsQuestion(false);
          }}
          onTitle={setDraftTitle}
          onBody={setDraftBody}
          onCourse={(id) => {
            setDraftCourse(id);
            setDraftChapter('');
          }}
          onChapter={setDraftChapter}
          onTags={setDraftTags}
          onTagInput={setTagInput}
          onAttachments={setDraftAttachments}
          onIsQuestion={setDraftIsQuestion}
          onError={setNotice}
          onSubmit={submitCreatePost}
          onClose={() => setCreateOpen(false)}
        />
      )}

      {reportTarget && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#14161A]/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setReportTarget(null);
          }}
        >
          <form
            onSubmit={submitReport}
            className={`${panelClass} w-full max-w-md p-5`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-title"
          >
            <div className="flex items-center justify-between">
              <h2 id="report-title" className="text-base font-semibold">
                Report content
              </h2>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                aria-label="Close report dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#687080]">
              Tell community admins why this content needs review.
            </p>
            <label className="mt-4 block text-xs font-medium">
              Reason
              <textarea
                required
                maxLength={500}
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                rows={4}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F6F8] p-3 text-sm outline-none focus:border-[#B42318]"
              />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#14161A] px-4 py-2 text-xs font-semibold text-white"
              >
                Submit report
              </button>
            </div>
          </form>
        </div>
      )}

      <AttachmentPreviewModal
        preview={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </DashboardShell>
  );
}

export default function CommunityHub({ postId }: { postId?: string }) {
  return (
    <Suspense fallback={<CommunityLoading />}>
      <CommunityHubInner postId={postId} />
    </Suspense>
  );
}

function QuickGeneralChatComposer({
  body,
  attachments,
  sending,
  onBody,
  onAttachments,
  onSubmit,
  onOpenTopicModal,
  onError,
}: {
  body: string;
  attachments: CommunityAttachment[];
  sending: boolean;
  onBody: (val: string) => void;
  onAttachments: (next: CommunityAttachment[]) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onOpenTopicModal: () => void;
  onError: (msg: string) => void;
}) {
  const [dragging, setDragging] = useState(false);

  async function uploadDroppedOrPasted(files: File[]) {
    if (files.length === 0) return;
    if (attachments.length + files.length > 4) {
      onError('You can attach up to 4 files per message.');
      return;
    }
    try {
      const uploaded = await uploadCommunityFiles(files);
      onAttachments([...attachments, ...uploaded]);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'File upload failed.');
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length > 0) {
      event.preventDefault();
      void uploadDroppedOrPasted(files);
    }
  }

  function handleDrop(event: DragEvent<HTMLFormElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length > 0) void uploadDroppedOrPasted(files);
  }

  return (
    <form
      onSubmit={onSubmit}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`${panelClass} space-y-3 p-4 transition-colors ${
        dragging ? 'border-[#B42318] bg-rose-50/30' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`${monoClass} uppercase text-[#687080]`}>
          Quick General Chat · Drop or paste images / PDFs
        </span>
        <button
          type="button"
          onClick={onOpenTopicModal}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B42318] hover:underline"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          Ask Topic / Course Question
        </button>
      </div>
      <textarea
        rows={2}
        maxLength={6000}
        value={body}
        onPaste={handlePaste}
        onChange={(event) => onBody(event.target.value)}
        placeholder="Share a quick update, drop a screenshot, or attach a PDF for everyone in the LMS..."
        className="w-full resize-none rounded-xl border border-slate-200 bg-[#F5F6F8] px-3 py-2.5 text-xs leading-relaxed outline-none transition-colors focus:border-[#B42318] focus:bg-white"
      />
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
        <AttachmentComposerBar
          attachments={attachments}
          onChange={onAttachments}
          onError={onError}
          compact
        />
        <button
          type="submit"
          disabled={sending || (!body.trim() && attachments.length === 0)}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#B42318] disabled:opacity-45"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{sending ? 'Sending...' : 'Send message'}</span>
        </button>
      </div>
    </form>
  );
}

function RepliesThread({
  post,
  comments,
  authors,
  currentUserId,
  isAdmin,
  isModerator,
  likes,
  locked,
  compact = false,
  onClose,
  onStoreChange,
  onReaction,
  onReport,
  onAccept,
  onDeleteComment,
  onPreview,
  onError,
}: {
  post: CommunityPost;
  comments: CommunityComment[];
  authors?: CommunityStore['authors'];
  currentUserId: string;
  isAdmin: boolean;
  isModerator: boolean;
  likes: CommunityStore['likes'];
  locked: boolean;
  compact?: boolean;
  onClose?: () => void;
  onStoreChange: (next: CommunityStore) => void;
  onReaction: (
    type: CommunityTargetType,
    id: string,
    mode: 'like' | 'emoji',
    emoji?: string,
  ) => void;
  onReport: (type: CommunityTargetType, id: string) => void;
  onAccept: (commentId: string) => void;
  onDeleteComment: (comment: CommunityComment) => void;
  onPreview: (target: PreviewTarget) => void;
  onError: (message: string) => void;
}) {
  const [replyText, setReplyText] = useState('');
  const [replyParent, setReplyParent] = useState<string | null>(null);
  const [replyAttachments, setReplyAttachments] = useState<CommunityAttachment[]>([]);
  const [replySending, setReplySending] = useState(false);

  const inputId = `community-reply-${post.id}`;
  const acceptedAnswer = comments.find((comment) => comment.isAccepted && !comment.deleted);
  const activeCount = comments.filter((c) => !c.deleted).length;
  const replyParentComment = replyParent
    ? comments.find((c) => c.id === replyParent)
    : undefined;
  const replyParentAuthor = replyParentComment
    ? getCommunityAuthor(replyParentComment.authorId, authors, replyParentComment.authorSnapshot)
    : undefined;

  const topLevel = comments.filter((comment) => !comment.parentId);
  const childrenFor = (id: string) => comments.filter((comment) => comment.parentId === id);

  async function handleReplyPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length === 0) return;
    event.preventDefault();
    if (replyAttachments.length + files.length > 4) {
      onError('You can attach up to 4 files per reply.');
      return;
    }
    try {
      const uploaded = await uploadCommunityFiles(files);
      setReplyAttachments([...replyAttachments, ...uploaded]);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'File upload failed.');
    }
  }

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!replyText.trim() && replyAttachments.length === 0) {
      onError('Write a reply or attach an image/PDF before submitting.');
      return;
    }
    setReplySending(true);
    try {
      const next = await apiAddComment({
        postId: post.id,
        body: replyText,
        parentId: replyParent,
        attachments: replyAttachments,
      });
      onStoreChange(next);
      setReplyText('');
      setReplyParent(null);
      setReplyAttachments([]);
      onError('');
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Your reply could not be posted.');
    } finally {
      setReplySending(false);
    }
  }

  const renderComment = (comment: CommunityComment, nested = false) => {
    const commentAuthor = getCommunityAuthor(comment.authorId, authors, comment.authorSnapshot);
    const canAccept =
      !comment.deleted &&
      post.status !== 'answered' &&
      (isModerator || post.authorId === currentUserId);
    const canDeleteThisComment =
      !comment.deleted && (comment.authorId === currentUserId || isAdmin);
    const isAdminCommentOverride = isAdmin && comment.authorId !== currentUserId;
    const commentLiked = likes.some(
      (like) =>
        like.userId === currentUserId &&
        like.targetType === 'comment' &&
        like.targetId === comment.id,
    );

    return (
      <article
        key={comment.id}
        className={`${
          comment.isAccepted
            ? 'rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5'
            : nested
            ? 'ml-6 border-l-2 border-slate-200/80 pl-3.5 pt-3 sm:ml-8'
            : 'border-t border-slate-200/70 pt-3 first:border-0 first:pt-0'
        }`}
      >
        <div className="flex items-start gap-2.5">
          <RoleAvatar
            authorId={comment.authorId}
            authors={authors}
            snapshot={comment.authorSnapshot}
            compact
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#14161A]">
                {comment.deleted ? 'Removed message' : commentAuthor.name}
              </span>
              {!comment.deleted && <RoleTag role={commentAuthor.role} />}
              <span className="text-[10px] text-[#9299A5]">{timeAgo(comment.createdAt)}</span>
              {comment.isAccepted && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#16803C]">
                  <Check className="h-3 w-3" />
                  Accepted answer
                </span>
              )}
              {canDeleteThisComment && (
                <button
                  type="button"
                  onClick={() => onDeleteComment(comment)}
                  className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-[#687080] hover:bg-rose-50 hover:text-[#B42318]"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>{isAdminCommentOverride ? 'Delete (Admin)' : 'Delete'}</span>
                </button>
              )}
            </div>

            {comment.replyToPreview && (
              <div className="mt-2 rounded-lg border-l-2 border-[#B42318] bg-white px-2.5 py-1.5 text-[11px] text-[#4E5563]">
                <span className="font-semibold text-[#14161A]">
                  {comment.replyToPreview.authorName}:{' '}
                </span>
                <span className="italic">{comment.replyToPreview.snippet}</span>
              </div>
            )}

            {comment.body && (
              <p
                className={`mt-1.5 whitespace-pre-wrap text-xs leading-relaxed ${
                  comment.deleted ? 'italic text-[#9299A5]' : 'text-[#4E5563]'
                }`}
              >
                {comment.body}
              </p>
            )}

            {!comment.deleted && (
              <AttachmentGallery
                attachments={comment.attachments ?? []}
                onPreview={onPreview}
                compact
              />
            )}

            {!comment.deleted && (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <ReactionBar
                  reactions={comment.reactions}
                  currentUserId={currentUserId}
                  onToggleEmoji={(emoji) => onReaction('comment', comment.id, 'emoji', emoji)}
                />
                {!locked && (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyParent(comment.id);
                      document.getElementById(inputId)?.focus();
                    }}
                    className="text-[10px] font-medium text-[#687080] hover:text-[#14161A]"
                  >
                    Reply
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onReaction('comment', comment.id, 'like')}
                  className={`inline-flex items-center gap-1 text-[10px] hover:text-[#B42318] ${
                    commentLiked ? 'font-semibold text-[#B42318]' : 'text-[#687080]'
                  }`}
                >
                  <ThumbsUp className="h-3 w-3" />
                  Helpful
                </button>
                <button
                  type="button"
                  onClick={() => onReport('comment', comment.id)}
                  className="text-[10px] text-[#687080] hover:text-[#B42318]"
                >
                  Report
                </button>
                {canAccept && !comment.isAccepted && !nested && (
                  <button
                    type="button"
                    onClick={() => onAccept(comment.id)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#16803C] hover:underline"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Mark accepted
                  </button>
                )}
              </div>
            )}

            {!nested && childrenFor(comment.id).map((child) => renderComment(child, true))}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div
      id={compact ? undefined : 'replies'}
      className={
        compact
          ? 'mt-3 rounded-xl border border-slate-200/80 bg-[#F8F9FA] p-3.5'
          : `${panelClass} p-5 sm:p-6`
      }
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className={`${compact ? 'text-xs' : 'text-sm'} font-semibold text-[#14161A]`}>
          Replies{' '}
          <span className="ml-1 font-mono text-xs font-normal text-[#687080]">
            {activeCount}
          </span>
        </h2>
        <div className="flex items-center gap-2">
          {acceptedAnswer && (
            <span className="text-[10px] font-medium text-[#16803C]">Answer accepted</span>
          )}
          {compact && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-[#687080] hover:bg-white hover:text-[#14161A]"
              aria-label="Hide replies"
            >
              <X className="h-3 w-3" />
              Hide
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 space-y-3">
        {acceptedAnswer && renderComment(acceptedAnswer)}
        {topLevel
          .filter((comment) => comment.id !== acceptedAnswer?.id)
          .map((comment) => renderComment(comment))}
        {comments.length === 0 && (
          <div
            className={`rounded-xl px-4 text-center ${
              compact ? 'bg-white py-4' : 'bg-[#F8F9FA] py-7'
            }`}
          >
            <p className="text-xs font-semibold text-[#14161A]">No replies yet</p>
            <p className="mt-0.5 text-[11px] text-[#687080]">
              Be the first to reply with text, screenshots, or PDFs.
            </p>
          </div>
        )}
      </div>

      {locked && !isAdmin ? (
        <p className="mt-4 rounded-lg bg-white px-3 py-2 text-xs text-[#687080]">
          Replies are locked for this discussion.
        </p>
      ) : (
        <form
          onSubmit={submitReply}
          className="mt-4 space-y-2.5 border-t border-slate-200/70 pt-3"
        >
          {replyParentComment && replyParentAuthor && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
              <div className="min-w-0 truncate">
                <span className="font-semibold text-[#14161A]">
                  Replying to {replyParentAuthor.name}:{' '}
                </span>
                <span className="text-[#687080]">
                  {replyParentComment.body || replyParentComment.attachments[0]?.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyParent(null)}
                className="shrink-0 text-[10px] font-medium text-[#B42318]"
              >
                Cancel
              </button>
            </div>
          )}

          <label htmlFor={inputId} className="sr-only">
            {replyParent ? 'Your quoted reply' : 'Add a reply'}
          </label>
          <textarea
            id={inputId}
            maxLength={3000}
            rows={compact ? 2 : 3}
            value={replyText}
            onPaste={handleReplyPaste}
            onChange={(event) => setReplyText(event.target.value)}
            placeholder="Write a reply or paste/attach an image or PDF..."
            className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs leading-relaxed outline-none focus:border-[#B42318]"
          />

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <AttachmentComposerBar
              attachments={replyAttachments}
              onChange={setReplyAttachments}
              onError={onError}
              compact
            />
            <button
              type="submit"
              disabled={replySending || (!replyText.trim() && replyAttachments.length === 0)}
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-3.5 text-xs font-semibold text-white hover:bg-[#B42318] disabled:opacity-45"
            >
              <Send className="h-3 w-3" />
              {replySending ? 'Posting...' : 'Reply'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function PostCard({
  post,
  postComments,
  authors,
  likes,
  liked,
  currentUserId,
  isAdmin,
  isModerator,
  canDelete,
  isAdminOverride,
  onStoreChange,
  onLike,
  onReaction,
  onReport,
  onAccept,
  onDelete,
  onDeleteComment,
  onPreview,
  onError,
}: {
  post: CommunityPost;
  postComments: CommunityComment[];
  authors?: CommunityStore['authors'];
  likes: CommunityStore['likes'];
  liked: boolean;
  currentUserId: string;
  isAdmin: boolean;
  isModerator: boolean;
  canDelete: boolean;
  isAdminOverride: boolean;
  onStoreChange: (next: CommunityStore) => void;
  onLike: () => void;
  onReaction: (
    type: CommunityTargetType,
    id: string,
    mode: 'like' | 'emoji',
    emoji?: string,
  ) => void;
  onReport: (type: CommunityTargetType, id: string) => void;
  onAccept: (commentId: string) => void;
  onDelete: () => void;
  onDeleteComment: (comment: CommunityComment) => void;
  onPreview: (target: PreviewTarget) => void;
  onError: (message: string) => void;
}) {
  const [repliesOpen, setRepliesOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(post.title);
  const [editBody, setEditBody] = useState(post.body);
  const [savingEdit, setSavingEdit] = useState(false);
  const author = getCommunityAuthor(post.authorId, authors, post.authorSnapshot);
  const preview = post.body.length > 210 ? `${post.body.slice(0, 210).trim()}…` : post.body;
  const hasCourseContext = Boolean(post.courseId);
  const commentCount = postComments.filter((comment) => !comment.deleted).length;

  return (
    <article
      className={`${panelClass} p-4 transition-shadow hover:shadow-[0_6px_20px_rgba(20,22,26,0.06)] sm:p-5`}
    >
      <div className="flex items-start gap-3">
        <RoleAvatar
          authorId={author.id}
          authors={authors}
          snapshot={post.authorSnapshot}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-xs font-semibold text-[#14161A]">{author.name}</span>
            <RoleTag role={author.role} />
            <CategoryBadge category={post.category} />
            <span className="text-[10px] text-[#9299A5]">{timeAgo(post.createdAt)}</span>
            {post.editedAt && <span className="text-[10px] text-[#9299A5]">edited</span>}
            {post.pinned && <Pin className="h-3.5 w-3.5 text-[#B42318]" aria-label="Pinned" />}
            {post.locked && <Lock className="h-3.5 w-3.5 text-[#687080]" aria-label="Locked" />}
            {canDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="ml-auto inline-flex items-center gap-1 rounded-md border border-transparent px-2 py-0.5 text-[10px] font-medium text-[#687080] hover:border-rose-200 hover:bg-rose-50 hover:text-[#B42318]"
                title={isAdminOverride ? 'Admin: delete this post' : 'Delete your post'}
              >
                <Trash2 className="h-3 w-3" />
                <span>{isAdminOverride ? 'Delete (Admin)' : 'Delete'}</span>
              </button>
            )}
          </div>

          {post.title && (
            <Link
              href={`/community/${post.id}`}
              className="mt-2 block text-[15px] font-semibold leading-snug tracking-[-0.01em] text-[#14161A] hover:text-[#B42318]"
            >
              {post.title}
            </Link>
          )}
          {post.authorId === currentUserId && <button type="button" onClick={() => setEditing((value) => !value)} className="mt-2 min-h-11 rounded-lg border border-slate-200 px-3 text-xs font-medium text-[#4E5563]">{editing ? 'Cancel edit' : 'Edit post'}</button>}
          {editing && <form className="mt-3 space-y-2" onSubmit={async (event) => {
            event.preventDefault();
            setSavingEdit(true);
            try {
              const next = await apiUpdatePost(post.id, { action: 'edit', title: editTitle, body: editBody });
              onStoreChange(next);
              setEditing(false);
            } catch (error) {
              onError(error instanceof Error ? error.message : 'Could not save post.');
            } finally { setSavingEdit(false); }
          }}>
            <input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={140} placeholder="Title" className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm" />
            <textarea value={editBody} onChange={(event) => setEditBody(event.target.value)} maxLength={6000} rows={4} className="w-full rounded-lg border border-slate-200 p-3 text-sm" />
            <button type="submit" disabled={savingEdit} className="min-h-11 rounded-lg bg-[#14161A] px-4 text-xs font-semibold text-white">{savingEdit ? 'Saving…' : 'Save changes'}</button>
          </form>}
          {preview && (
            <p
              className={`${
                post.title ? 'mt-1.5' : 'mt-2'
              } whitespace-pre-wrap text-xs leading-relaxed text-[#4E5563]`}
            >
              {preview}
            </p>
          )}

          <AttachmentGallery
            attachments={post.attachments ?? []}
            onPreview={onPreview}
            compact
          />

          {(hasCourseContext || post.isQuestion || post.tags.length > 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {post.courseId && (
                <Link
                  href={`/community?course=${post.courseId}`}
                  className="rounded-md border border-slate-200/80 bg-[#F8F9FA] px-2 py-0.5 text-[10px] font-medium text-[#4E5563]"
                >
                  {getCourseLabel(post.courseId)}
                </Link>
              )}
              {post.courseId && post.chapterId && (
                <span className="max-w-full truncate rounded-md border border-slate-200/80 px-2 py-0.5 text-[10px] text-[#687080]">
                  {getChapterLabel(post.courseId, post.chapterId)}
                </span>
              )}
              <StatusChip post={post} />
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className={`rounded-md bg-[#F5F6F8] px-1.5 py-0.5 ${monoClass} text-[#687080]`}
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <ReactionBar
              reactions={post.reactions}
              currentUserId={currentUserId}
              onToggleEmoji={(emoji) => onReaction('post', post.id, 'emoji', emoji)}
            />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#687080]">
              <button
                type="button"
                onClick={onLike}
                aria-pressed={liked}
                className={`inline-flex items-center gap-1 rounded px-1 py-1 hover:text-[#B42318] ${
                  liked ? 'font-semibold text-[#B42318]' : ''
                }`}
              >
                <ThumbsUp className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                {post.likesCount}
              </button>
              <button
                type="button"
                onClick={() => setRepliesOpen((prev) => !prev)}
                aria-expanded={repliesOpen}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:text-[#14161A] ${
                  repliesOpen ? 'bg-[#F5F6F8] font-semibold text-[#B42318]' : ''
                }`}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>
                  {commentCount} {commentCount === 1 ? 'reply' : 'replies'}
                </span>
              </button>
              <Link
                href={`/community/${post.id}`}
                className="inline-flex items-center gap-1 font-medium text-[#4E5563] hover:text-[#B42318]"
              >
                Open thread <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {repliesOpen && (
            <RepliesThread
              post={post}
              comments={postComments}
              authors={authors}
              currentUserId={currentUserId}
              isAdmin={isAdmin}
              isModerator={isModerator}
              likes={likes}
              locked={Boolean(post.locked)}
              compact
              onClose={() => setRepliesOpen(false)}
              onStoreChange={onStoreChange}
              onReaction={onReaction}
              onReport={onReport}
              onAccept={onAccept}
              onDeleteComment={onDeleteComment}
              onPreview={onPreview}
              onError={onError}
            />
          )}
        </div>
      </div>
    </article>
  );
}

function CreatePostModal({
  tab,
  title,
  body,
  courseId,
  chapterId,
  tags,
  tagInput,
  attachments,
  isQuestion,
  submitting,
  error,
  onTab,
  onTitle,
  onBody,
  onCourse,
  onChapter,
  onTags,
  onTagInput,
  onAttachments,
  onIsQuestion,
  onError,
  onSubmit,
  onClose,
}: {
  tab: CommunityCategory;
  title: string;
  body: string;
  courseId: string;
  chapterId: string;
  tags: string[];
  tagInput: string;
  attachments: CommunityAttachment[];
  isQuestion: boolean;
  submitting: boolean;
  error: string;
  onTab: (tab: CommunityCategory) => void;
  onTitle: (value: string) => void;
  onBody: (value: string) => void;
  onCourse: (value: string) => void;
  onChapter: (value: string) => void;
  onTags: (value: string[]) => void;
  onTagInput: (value: string) => void;
  onAttachments: (value: CommunityAttachment[]) => void;
  onIsQuestion: (value: boolean) => void;
  onError: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  const course = courses.find((item) => item.id === courseId);
  const chapters = course?.lessons ?? [];

  const addTag = () => {
    const tag = tagInput.trim().replace(/^#/, '').toLowerCase().slice(0, 32);
    if (tag && !tags.includes(tag) && tags.length < 5) onTags([...tags, tag]);
    onTagInput('');
  };

  async function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length === 0) return;
    event.preventDefault();
    if (attachments.length + files.length > 4) {
      onError('You can attach up to 4 files per post.');
      return;
    }
    try {
      const uploaded = await uploadCommunityFiles(files);
      onAttachments([...attachments, ...uploaded]);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'File upload failed.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-[#14161A]/40 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={onSubmit}
        className={`${panelClass} my-auto w-full max-w-2xl p-5 sm:p-6`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="discussion-modal-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={`${monoClass} uppercase text-[#B42318]`}>Community Composer</p>
            <h2 id="discussion-modal-title" className="mt-1 text-xl font-semibold">
              Create post or message
            </h2>
            <p className="mt-1 text-xs text-[#687080]">
              Choose General Chat for open messages, or Accurate Academy Course to optionally tag a course.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-2 text-[#687080] hover:bg-[#F5F6F8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* General Chat and optional Accurate Academy Course channels */}
        <div
          role="tablist"
          aria-label="Post type"
          className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F5F6F8] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'general'}
            onClick={() => onTab('general')}
            className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              tab === 'general'
                ? 'bg-white font-semibold text-[#14161A] shadow-sm'
                : 'text-[#687080] hover:text-[#14161A]'
            }`}
          >
            General Chat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'topic'}
            onClick={() => onTab('topic')}
            className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              tab === 'topic'
                ? 'bg-white font-semibold text-[#14161A] shadow-sm'
                : 'text-[#687080] hover:text-[#14161A]'
            }`}
          >
            Accurate Academy Course
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-[#B42318]">
            {error}
          </p>
        )}

        <div className="mt-4 space-y-4">
          <label className="block text-xs font-medium text-[#14161A]">
            Headline <span className="text-[#687080]">(optional)</span>
            <input
              maxLength={140}
              value={title}
              onChange={(event) => onTitle(event.target.value)}
              placeholder={
                tab === 'general'
                  ? 'Optional subject or headline...'
                  : 'Optional question title...'
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-[#F5F6F8] px-3 text-sm outline-none focus:border-[#B42318] focus:bg-white"
            />
          </label>

          <label className="block text-xs font-medium text-[#14161A]">
            Message{' '}
            <span className="text-[#687080]">
              (optional if attaching an image or PDF)
            </span>
            <textarea
              maxLength={6000}
              rows={4}
              value={body}
              onPaste={handlePaste}
              onChange={(event) => onBody(event.target.value)}
              placeholder={
                tab === 'general'
                  ? 'Write a chat message, share a tip, or paste an image / attach a PDF...'
                  : 'Ask your question or share insights — link a course/chapter below only if helpful...'
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F6F8] p-3 text-sm leading-relaxed outline-none focus:border-[#B42318] focus:bg-white"
            />
            <span className="mt-1 block text-right text-[10px] text-[#9299A5]">
              {body.length}/6000
            </span>
          </label>

          {tab === 'topic' && (
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-[#F8F9FA] p-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium">
                  Course <span className="text-[#687080]">(optional)</span>
                  <select
                    value={courseId}
                    onChange={(event) => onCourse(event.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#B42318]"
                  >
                    <option value="">None / General topic</option>
                    {courses.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.shortTitle}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-medium">
                  Chapter <span className="text-[#687080]">(optional)</span>
                  <select
                    value={chapterId}
                    disabled={!courseId}
                    onChange={(event) => onChapter(event.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#B42318] disabled:opacity-50"
                  >
                    <option value="">
                      {courseId ? 'Any chapter (optional)' : 'Pick a course to choose chapter'}
                    </option>
                    {chapters.map((chapter) => (
                      <option key={chapter.no} value={chapter.no}>
                        Ch. {chapter.no} · {chapter.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#4E5563]">
                <input
                  type="checkbox"
                  checked={isQuestion}
                  onChange={(event) => onIsQuestion(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#B42318] focus:ring-[#B42318]"
                />
                <span>Mark as Q&amp;A question (allows marking an Accepted Answer)</span>
              </label>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-xs font-medium text-[#14161A]">
              Images, PDFs &amp; Attachments <span className="text-[#687080]">(optional)</span>
            </p>
            <AttachmentComposerBar
              attachments={attachments}
              onChange={onAttachments}
              onError={onError}
            />
          </div>

          <div>
            <label htmlFor="discussion-tags" className="block text-xs font-medium">
              Tags <span className="text-[#687080]">(optional, up to 5)</span>
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="discussion-tags"
                value={tagInput}
                onChange={(event) => onTagInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Add a tag and press Enter"
                className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-[#F5F6F8] px-3 text-xs outline-none focus:border-[#B42318]"
              />
              <button
                type="button"
                onClick={addTag}
                disabled={tags.length >= 5}
                className="rounded-lg border border-slate-200 px-3 text-xs font-medium disabled:opacity-40"
              >
                Add
              </button>
            </div>
            {tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onTags(tags.filter((item) => item !== tag))}
                    className="rounded-md bg-[#F5F6F8] px-2 py-1 text-[10px] text-[#4E5563]"
                  >
                    #{tag} ×
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-medium text-[#4E5563] hover:bg-[#F8F9FA]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#14161A] px-5 text-xs font-semibold text-white hover:bg-[#B42318] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting
              ? 'Publishing...'
              : tab === 'general'
              ? 'Post to General Chat'
              : 'Publish Topic Post'}
          </button>
        </div>
      </form>
    </div>
  );
}

function DetailView({
  post,
  comments,
  authors,
  currentUserId,
  isAdmin,
  isModerator,
  likes,
  locked,
  onBack,
  onStoreChange,
  onReaction,
  onReport,
  onAccept,
  onModerate,
  onDeletePost,
  onDeleteComment,
  onPreview,
  onError,
}: {
  post?: CommunityPost;
  comments: CommunityComment[];
  authors?: CommunityStore['authors'];
  currentUserId: string;
  isAdmin: boolean;
  isModerator: boolean;
  likes: CommunityStore['likes'];
  locked: boolean;
  onBack: () => void;
  onStoreChange: (next: CommunityStore) => void;
  onReaction: (
    type: CommunityTargetType,
    id: string,
    mode: 'like' | 'emoji',
    emoji?: string,
  ) => void;
  onReport: (type: CommunityTargetType, id: string) => void;
  onAccept: (commentId: string) => void;
  onModerate: (action: 'pin' | 'lock') => void;
  onDeletePost: (post: CommunityPost) => void;
  onDeleteComment: (comment: CommunityComment) => void;
  onPreview: (target: PreviewTarget) => void;
  onError: (message: string) => void;
}) {
  const [showReplies, setShowReplies] = useState(true);
  if (!post) {
    return (
      <section className={`${panelClass} p-10 text-center`}>
        <h1 className="text-lg font-semibold">Discussion not found</h1>
        <p className="mt-2 text-sm text-[#687080]">
          It may have been deleted or the link may be incorrect.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 rounded-lg bg-[#14161A] px-4 py-2 text-xs font-semibold text-white"
        >
          Back to community
        </button>
      </section>
    );
  }

  const author = getCommunityAuthor(post.authorId, authors, post.authorSnapshot);
  const canDeleteCurrentPost = post.authorId === currentUserId || isAdmin;
  const activeReplyCount = comments.filter((c) => !c.deleted).length;
  const postLiked = likes.some(
    (like) =>
      like.userId === currentUserId && like.targetType === 'post' && like.targetId === post.id,
  );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-11 items-center gap-2 text-xs font-medium text-[#687080] hover:text-[#14161A] lg:col-span-12"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to community
      </button>
      <section className="min-w-0 space-y-4 lg:col-span-8">
        <article className={`${panelClass} p-5 sm:p-7`}>
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={post.category} />
            {post.courseId && (
              <span className="rounded-md border border-slate-200 bg-[#F8F9FA] px-2 py-0.5 text-[10px] font-medium text-[#4E5563]">
                {getCourseLabel(post.courseId)}
              </span>
            )}
            <StatusChip post={post} />
            {post.pinned && (
              <span className="inline-flex items-center gap-1 text-[10px] text-[#B42318]">
                <Pin className="h-3 w-3" />
                Pinned
              </span>
            )}
            {locked && (
              <span className="inline-flex items-center gap-1 text-[10px] text-[#687080]">
                <Lock className="h-3 w-3" />
                Locked
              </span>
            )}
          </div>

          {post.title && (
            <h1 className="mt-4 text-xl font-semibold leading-snug tracking-[-0.02em] text-[#14161A] sm:text-2xl">
              {post.title}
            </h1>
          )}

          <div className="mt-4 flex items-center gap-2.5">
            <RoleAvatar
              authorId={author.id}
              authors={authors}
              snapshot={post.authorSnapshot}
              compact
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold">{author.name}</span>
                <RoleTag role={author.role} />
              </div>
              <p className="text-[10px] text-[#687080]">
                {author.title} · {timeAgo(post.createdAt)}
              </p>
            </div>
          </div>

          {post.body && (
            <div className="mt-5 whitespace-pre-wrap text-sm leading-7 text-[#4E5563]">
              {post.body}
            </div>
          )}

          <AttachmentGallery attachments={post.attachments ?? []} onPreview={onPreview} />

          {post.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className={`rounded-md bg-[#F5F6F8] px-2 py-1 ${monoClass} text-[#687080]`}
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
            <ReactionBar
              reactions={post.reactions}
              currentUserId={currentUserId}
              onToggleEmoji={(emoji) => onReaction('post', post.id, 'emoji', emoji)}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-[11px] text-[#687080]">
                <button
                  type="button"
                  onClick={() => onReaction('post', post.id, 'like')}
                  className={`inline-flex items-center gap-1.5 hover:text-[#B42318] ${
                    postLiked ? 'font-semibold text-[#B42318]' : ''
                  }`}
                >
                  <Heart className={`h-4 w-4 ${postLiked ? 'fill-current' : ''}`} />
                  {post.likesCount} likes
                </button>
                <button
                  type="button"
                  onClick={() => setShowReplies((prev) => !prev)}
                  aria-expanded={showReplies}
                  className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-colors hover:text-[#14161A] ${
                    showReplies ? 'bg-[#F5F6F8] font-semibold text-[#B42318]' : ''
                  }`}
                >
                  <MessageCircle className="h-4 w-4" />
                  {activeReplyCount} {activeReplyCount === 1 ? 'reply' : 'replies'}
                </button>
                <span>{post.viewsCount} views</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canDeleteCurrentPost && (
                  <button
                    type="button"
                    onClick={() => onDeletePost(post)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-semibold text-[#B42318] hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isAdmin && post.authorId !== currentUserId ? 'Delete (Admin)' : 'Delete post'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onReport('post', post.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-medium text-[#687080] hover:border-rose-200 hover:text-[#B42318]"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Report
                </button>
                {isModerator && (
                  <details className="relative">
                    <summary
                      className="flex h-8 w-9 cursor-pointer list-none items-center justify-center rounded-lg border border-slate-200 text-[#687080] hover:bg-[#F5F6F8]"
                      aria-label="Moderation options"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </summary>
                    <div className="absolute right-0 z-10 mt-1 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                      <button
                        type="button"
                        onClick={() => onModerate('pin')}
                        className="w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-[#F5F6F8]"
                      >
                        {post.pinned ? 'Unpin post' : 'Pin post'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onModerate('lock')}
                        className="w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-[#F5F6F8]"
                      >
                        {locked ? 'Unlock replies' : 'Lock replies'}
                      </button>
                    </div>
                  </details>
                )}
              </div>
            </div>
          </div>
        </article>

        {showReplies && (
          <RepliesThread
            post={post}
            comments={comments}
            authors={authors}
            currentUserId={currentUserId}
            isAdmin={isAdmin}
            isModerator={isModerator}
            likes={likes}
            locked={locked}
            onStoreChange={onStoreChange}
            onReaction={onReaction}
            onReport={onReport}
            onAccept={onAccept}
            onDeleteComment={onDeleteComment}
            onPreview={onPreview}
            onError={onError}
          />
        )}
      </section>

      <aside className="self-start lg:col-span-4">
        <section className={`${panelClass} p-4`}>
          <h2 className="text-xs font-semibold">Thread details</h2>
          <div className="mt-3 space-y-3 text-xs">
            <div>
              <p className={`${monoClass} uppercase text-[#9299A5]`}>Channel</p>
              <p className="mt-1 text-[#4E5563]">
                {post.category === 'general' ? 'General Chat' : 'Topic / Course'}
              </p>
            </div>
            <div>
              <p className={`${monoClass} uppercase text-[#9299A5]`}>Course</p>
              <p className="mt-1 text-[#4E5563]">{getCourseLabel(post.courseId)}</p>
            </div>
            <div>
              <p className={`${monoClass} uppercase text-[#9299A5]`}>Chapter</p>
              <p className="mt-1 text-[#4E5563]">
                {getChapterLabel(post.courseId, post.chapterId)}
              </p>
            </div>
            <div>
              <p className={`${monoClass} uppercase text-[#9299A5]`}>Posted</p>
              <p className="mt-1 text-[#4E5563]">{new Date(post.createdAt).toLocaleString()}</p>
            </div>
          </div>
        </section>
      </aside>
    </div>
  );
}
