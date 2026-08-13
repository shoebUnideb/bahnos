import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Lock, Users, Pin, EyeOff, Eye, Pencil, Trash2,
  MessageCircle, Calendar, MapPin, ExternalLink, Send,
  Bookmark, Share2, MoreHorizontal, ChevronDown,
  Flag, Hash, Globe, Building2,
} from 'lucide-react';
import { feedApi } from '../../api/feed';
import { workspacesApi } from '../../api/workspaces';
import apiClient, { ApiError } from '../../api/apiClient';
import CreatePostModal from '../../components/feed/CreatePostModal';
import SharePostModal from '../../components/feed/SharePostModal';
import Avatar from '../../components/ui/Avatar';
import { relativeTime } from '../../utils/time';
import { useAuth } from '../../context/AuthContext';
import type { FeedPost, FeedComment, ReactionEmoji, WorkspaceMembers, Workspace } from '../../types';

const EMOJI_MAP: Record<ReactionEmoji, string> = {
  like: '👍', love: '❤️', clap: '👏', fire: '🔥', celebrate: '🎉',
};

interface WorkspaceAccessInfo {
  workspaceId: number;
  workspaceName: string;
  privacy: string;
  slug: string | null;
  autoAccept: boolean;
}

export default function FeedPostDetailPage() {
  const { postId }   = useParams<{ postId: string }>();
  const navigate     = useNavigate();
  const { user }     = useAuth();

  const [post, setPost]           = useState<FeedPost | null>(null);
  const [loading, setLoading]     = useState(true);
  const [notFound, setNotFound]   = useState(false);
  const [accessInfo, setAccessInfo] = useState<WorkspaceAccessInfo | null>(null);
  const [editing, setEditing]     = useState(false);
  const [joining, setJoining]     = useState(false);
  const [joined, setJoined]       = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [menuOpen, setMenuOpen]   = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Comments
  const [comments, setComments]         = useState<FeedComment[]>([]);
  const [commentCount, setCommentCount] = useState(0);
  const [newComment, setNewComment]     = useState('');
  const [submitting, setSubmitting]     = useState(false);
  const [sortNew, setSortNew]           = useState(false);

  // Sidebar data
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers]     = useState<WorkspaceMembers | null>(null);
  const [related, setRelated]     = useState<FeedPost[]>([]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    if (!postId) return;
    setLoading(true);
    setNotFound(false);
    setAccessInfo(null);
    setPost(null);
    setComments([]);
    setWorkspace(null);
    setMembers(null);
    setRelated([]);

    feedApi.detail(Number(postId))
      .then(async p => {
        // Workspace posts belong at /w/:slug/post/:id — redirect there
        if (p.workspace_slug) {
          navigate(`/w/${p.workspace_slug}/post/${p.id}`, { replace: true });
          return;
        }

        setPost(p);
        setCommentCount(p.comment_count);

        // Load comments immediately on detail page
        const c = await feedApi.getComments(p.id).catch(() => [] as FeedComment[]);
        setComments(c);

        // Sidebar: workspace info + members
        if (p.workspace) {
          workspacesApi.get(p.workspace).then(ws => setWorkspace(ws)).catch(() => {});
          workspacesApi.getMembers(p.workspace).then(m => setMembers(m)).catch(() => {});
        }

        // Sidebar: related posts (prefer same tag, dedup current)
        feedApi.list().then(posts => {
          const tag = p.tags_list[0];
          let rel = posts.filter(x => x.id !== p.id);
          if (tag) {
            rel = [
              ...rel.filter(x => x.tags_list.includes(tag)),
              ...rel.filter(x => !x.tags_list.includes(tag)),
            ];
          }
          setRelated(rel.slice(0, 3));
        }).catch(() => {});
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 403) {
          const data = err.data as Record<string, unknown>;
          if (data?.detail === 'workspace_access_required') {
            setAccessInfo({
              workspaceId:   data.workspace_id    as number,
              workspaceName: data.workspace_name  as string,
              privacy:       data.workspace_privacy as string,
              slug:          (data.workspace_slug as string | null) ?? null,
              autoAccept:    data.workspace_auto_accept as boolean,
            });
            return;
          }
        }
        setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [postId]);

  const handleJoin = async () => {
    if (!accessInfo) return;
    setJoining(true);
    try {
      await apiClient.initCsrf();
      await workspacesApi.join(accessInfo.workspaceId);
      setJoined(true);
    } finally {
      setJoining(false);
    }
  };

  const handleReact = async (emoji: ReactionEmoji) => {
    if (!post) return;
    await apiClient.initCsrf();
    const counts = { ...(post.reaction_counts ?? {}) } as Record<ReactionEmoji, number>;
    if (post.my_reaction === emoji) {
      await feedApi.unreact(post.id);
      counts[emoji] = Math.max(0, (counts[emoji] ?? 0) - 1);
      setPost({ ...post, my_reaction: null, reaction_counts: counts });
    } else {
      const prev = post.my_reaction;
      await feedApi.react(post.id, emoji);
      counts[emoji] = (counts[emoji] ?? 0) + 1;
      if (prev) counts[prev] = Math.max(0, (counts[prev] ?? 0) - 1);
      setPost({ ...post, my_reaction: emoji, reaction_counts: counts });
    }
  };

  const handleBookmark = async () => {
    if (!post) return;
    await apiClient.initCsrf();
    if (post.is_bookmarked) {
      await feedApi.unbookmark(post.id);
      setPost({ ...post, is_bookmarked: false });
    } else {
      await feedApi.bookmark(post.id);
      setPost({ ...post, is_bookmarked: true });
    }
  };

  const submitComment = async () => {
    if (!post || !newComment.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.initCsrf();
      const c = await feedApi.addComment(post.id, newComment.trim());
      setComments(prev => [...prev, c]);
      setCommentCount(n => n + 1);
      setNewComment('');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteComment = async (cid: number) => {
    if (!post) return;
    await apiClient.initCsrf();
    await feedApi.deleteComment(post.id, cid);
    setComments(prev => prev.filter(c => c.id !== cid));
    setCommentCount(n => Math.max(0, n - 1));
  };

  const handleDelete = async () => {
    if (!post) return;
    setMenuOpen(false);
    await apiClient.initCsrf();
    await feedApi.delete(post.id);
    navigate(-1);
  };

  const handlePin = async () => {
    if (!post) return;
    setMenuOpen(false);
    setPost(await feedApi.pin(post.id));
  };

  const handleHide = async () => {
    if (!post) return;
    setMenuOpen(false);
    setPost(await feedApi.hide(post.id));
  };

  // ── Loading skeleton ────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="px-1 py-4 space-y-5">
        <div className="skeleton-shimmer h-5 w-28 rounded" />
        <div className="flex gap-5">
          <div className="flex-1 space-y-4">
            <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-4">
              <div className="flex gap-3">
                <div className="skeleton-shimmer w-12 h-12 rounded-lg shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="skeleton-shimmer h-4 w-36 rounded" />
                  <div className="skeleton-shimmer h-3 w-52 rounded" />
                </div>
              </div>
              <div className="skeleton-shimmer h-6 w-3/4 rounded" />
              <div className="space-y-2">
                {[1, 2, 3].map(i => <div key={i} className="skeleton-shimmer h-3 rounded" style={{ width: `${95 - i * 10}%` }} />)}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-3">
              <div className="skeleton-shimmer h-4 w-28 rounded" />
              {[1, 2].map(i => (
                <div key={i} className="flex gap-2.5">
                  <div className="skeleton-shimmer w-7 h-7 rounded-lg shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="skeleton-shimmer h-3 w-24 rounded" />
                    <div className="skeleton-shimmer h-3 w-full rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="hidden lg:flex flex-col gap-4 w-72 shrink-0">
            <div className="skeleton-shimmer h-36 rounded-xl" />
            <div className="skeleton-shimmer h-48 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  // ── Workspace access gate ───────────────────────────────────────────────────

  if (accessInfo) {
    const isPrivate = accessInfo.privacy === 'private' || accessInfo.privacy === 'secret';
    const wsPath    = accessInfo.slug ? `/w/${accessInfo.slug}` : `/workspaces/${accessInfo.workspaceId}`;

    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-5">
          {isPrivate
            ? <Lock size={24} className="text-gray-400" />
            : <Users size={24} className="text-gray-500" />}
        </div>
        <h2 className="text-[16px] font-bold text-gray-900 mb-2">
          {isPrivate ? 'Private workspace' : 'Members only'}
        </h2>
        <p className="text-[13px] text-gray-500 mb-1">This post belongs to the workspace</p>
        <p className="text-[14px] font-semibold text-gray-800 mb-5">{accessInfo.workspaceName}</p>
        {isPrivate ? (
          <p className="text-[12.5px] text-gray-400 mb-6">This workspace is private. You need an invitation to join.</p>
        ) : (
          <p className="text-[12.5px] text-gray-400 mb-6">
            {joined
              ? (accessInfo.autoAccept ? 'You have joined! You can now view the post.' : 'Your request has been sent. Once approved, you can view this post.')
              : 'Join this workspace to view its posts and content.'}
          </p>
        )}
        <div className="flex flex-col items-center gap-3">
          {!isPrivate && !joined && (
            <button onClick={handleJoin} disabled={joining}
              className="px-5 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[13px] font-semibold rounded-xl transition-colors">
              {joining ? 'Sending request…' : accessInfo.autoAccept ? 'Join workspace' : 'Request to join'}
            </button>
          )}
          {!isPrivate && joined && (
            <button onClick={() => navigate(wsPath)}
              className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold rounded-xl transition-colors">
              Go to workspace
            </button>
          )}
          <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-[13px] text-gray-400 hover:text-gray-600 transition-colors">
            <ArrowLeft size={13} /> Go back
          </button>
        </div>
      </div>
    );
  }

  // ── Not found ───────────────────────────────────────────────────────────────

  if (notFound || !post) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <p className="text-[15px] font-semibold text-gray-700 mb-2">Post not found</p>
        <p className="text-[13px] text-gray-400 mb-6">It may have been deleted or you don't have access.</p>
        <button onClick={() => navigate(-1)} className="text-[13px] text-primary-600 hover:underline font-medium">← Go back</button>
      </div>
    );
  }

  // ── Derived values ──────────────────────────────────────────────────────────

  const authorName      = `${post.author.first_name ?? ''} ${post.author.last_name ?? ''}`.trim() || post.author.username;
  const isAuthor        = user?.id === post.author.id;
  const isAdmin         = user?.role === 'superadmin';
  const canManage       = isAuthor || isAdmin;
  const primaryTag      = post.tags_list[0];
  const approvedMembers = members?.approved ?? [];

  const sortedComments = [...comments].sort((a, b) =>
    sortNew
      ? new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      : new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  // ── Main render ─────────────────────────────────────────────────────────────

  return (
    <div className="py-4">

      {/* Back button — subtle but visible */}
      <button
        onClick={() => navigate('/feed')}
        className="flex items-center gap-1.5 text-[12.5px] text-gray-400 hover:text-gray-700 font-medium mb-5 transition-colors group"
      >
        <ArrowLeft size={13} className="group-hover:-translate-x-0.5 transition-transform" />
        Back to Feed
      </button>

      <div className="flex flex-col lg:flex-row gap-5 items-start">

        {/* ══ Main column ═══════════════════════════════════════════════════════ */}
        <div className="flex-1 min-w-0 space-y-4">

          {/* ── Post card ── */}
          <div className={`bg-white rounded-xl border shadow-sm ${post.is_hidden ? 'border-amber-200 opacity-80' : 'border-[#e0e0e0]'}`}>

            {/* Author header */}
            <div className="flex items-start justify-between px-5 pt-5 pb-4">
              <div className="flex items-center gap-3.5">
                <Link to={`/profiles/${post.author.id}`} className="shrink-0">
                  <Avatar name={authorName} size="md" src={post.author.profile_picture ?? undefined} />
                </Link>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link to={`/profiles/${post.author.id}`}
                      className="text-[14px] font-bold text-gray-900 hover:text-primary-700 transition-colors">
                      {authorName}
                    </Link>
                    <span className={`text-[10px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full ${
                      post.author.role === 'mentor' ? 'bg-primary-50 text-primary-600' : 'bg-violet-50 text-violet-600'
                    }`}>
                      {post.author.role === 'superadmin' ? 'Admin' : post.author.role}
                    </span>
                    {post.is_pinned && (
                      <span className="flex items-center gap-0.5 text-[10px] font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                        <Pin size={9} fill="currentColor" /> Pinned
                      </span>
                    )}
                    {post.is_hidden && (
                      <span className="flex items-center gap-0.5 text-[10px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                        <EyeOff size={9} /> Hidden
                      </span>
                    )}
                    {post.post_type === 'event' && (
                      <span className="text-[10px] font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded-full">Event</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span className="text-[11.5px] text-gray-400">{relativeTime(post.created_at)}</span>
                    {workspace && (
                      <>
                        <span className="text-gray-200">·</span>
                        <Link to={`/w/${workspace.slug}`}
                          className="flex items-center gap-1 text-[11.5px] text-primary-500 hover:underline">
                          <Building2 size={10} /> {workspace.name}
                        </Link>
                      </>
                    )}
                    {primaryTag && (
                      <>
                        <span className="text-gray-200">·</span>
                        <span className="flex items-center gap-0.5 text-[11.5px] text-primary-400">
                          <Hash size={10} />{primaryTag}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Header actions */}
              <div className="flex items-center gap-0.5 shrink-0">
                <button onClick={handleBookmark}
                  title={post.is_bookmarked ? 'Remove bookmark' : 'Bookmark'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    post.is_bookmarked
                      ? 'text-primary-600 bg-primary-50'
                      : 'text-gray-300 hover:text-gray-500 hover:bg-gray-100'
                  }`}>
                  <Bookmark size={15} fill={post.is_bookmarked ? 'currentColor' : 'none'} />
                </button>
                {canManage && (
                  <div className="relative" ref={menuRef}>
                    <button onClick={() => setMenuOpen(v => !v)}
                      className="p-1.5 text-gray-300 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
                      <MoreHorizontal size={15} />
                    </button>
                    {menuOpen && (
                      <div className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-1.5 px-1.5 space-y-0.5">
                        {isAuthor && (
                          <button onClick={() => { setMenuOpen(false); setEditing(true); }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50 rounded-lg transition-colors">
                            <Pencil size={13} /> Edit post
                          </button>
                        )}
                        {isAdmin && (
                          <button onClick={handlePin}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50 rounded-lg transition-colors">
                            <Pin size={13} /> {post.is_pinned ? 'Unpin' : 'Pin to top'}
                          </button>
                        )}
                        {isAdmin && (
                          <button onClick={handleHide}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50 rounded-lg transition-colors">
                            {post.is_hidden ? <Eye size={13} /> : <EyeOff size={13} />}
                            {post.is_hidden ? 'Unhide' : 'Hide post'}
                          </button>
                        )}
                        <div className="border-t border-gray-100 my-1" />
                        <button onClick={handleDelete}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 text-[12.5px] text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                          <Trash2 size={13} /> Delete post
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Post content */}
            <div className="px-5 pb-4">
              <h1 className="text-[18px] font-bold text-gray-900 mb-3 leading-snug">{post.title}</h1>

              {(post.body || post.image) && (
                <div className={post.body && post.image ? 'flex gap-4 items-start' : ''}>
                  {post.body && (
                    <div className="flex-1 min-w-0">
                      <div className="post-body text-[13.5px] text-gray-700 leading-relaxed prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ __html: post.body }} />
                    </div>
                  )}
                  {post.image && (
                    <img src={post.image} alt=""
                      className={`rounded-xl object-cover ${post.body ? 'w-40 h-28 shrink-0' : 'w-full max-h-80 mt-3'}`} />
                  )}
                </div>
              )}

              {post.link_url && (
                <a href={post.link_url} target="_blank" rel="noreferrer"
                  className="mt-4 flex items-center gap-2 px-3.5 py-3 bg-gray-50 border border-gray-100 rounded-xl text-[12.5px] text-primary-600 hover:bg-gray-100 transition-colors">
                  <ExternalLink size={13} className="shrink-0" />
                  <span className="truncate">{post.link_title || post.link_url}</span>
                </a>
              )}

              {post.post_type === 'event' && (post.event_date || post.event_location) && (
                <div className="mt-4 flex flex-wrap gap-4 px-4 py-3 bg-green-50 border border-green-100 rounded-xl">
                  {post.event_date && (
                    <div className="flex items-center gap-1.5 text-[12px] text-green-800">
                      <Calendar size={12} />
                      {new Date(post.event_date).toLocaleString(undefined, {
                        weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                      })}
                    </div>
                  )}
                  {post.event_location && (
                    <div className="flex items-center gap-1.5 text-[12px] text-green-700">
                      <MapPin size={12} /> {post.event_location}
                    </div>
                  )}
                </div>
              )}

              {post.tags_list.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {post.tags_list.map(t => (
                    <span key={t} className="px-2.5 py-1 bg-gray-100 text-gray-500 text-[11.5px] rounded-lg font-medium">#{t}</span>
                  ))}
                </div>
              )}
            </div>

            {/* Reaction summary chips (shows when there are reactions) */}
            {post.allow_reactions && post.reaction_counts && Object.values(post.reaction_counts).some(v => v > 0) && (
              <div className="px-5 py-2.5 border-t border-gray-50 flex items-center gap-1.5 flex-wrap">
                {(Object.entries(EMOJI_MAP) as [ReactionEmoji, string][]).map(([emoji, glyph]) => {
                  const count = post.reaction_counts?.[emoji] ?? 0;
                  if (!count) return null;
                  return (
                    <button key={emoji} onClick={() => handleReact(emoji)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12.5px] border transition-colors ${
                        post.my_reaction === emoji
                          ? 'bg-primary-50 border-primary-200 text-primary-700 font-semibold'
                          : 'bg-white border-gray-100 text-gray-600 hover:border-gray-200 hover:bg-gray-50'
                      }`}>
                      <span>{glyph}</span>
                      <span>{count}</span>
                    </button>
                  );
                })}
                {commentCount > 0 && (
                  <span className="flex items-center gap-1 text-[12px] text-gray-400 ml-1">
                    <MessageCircle size={12} /> {commentCount}
                  </span>
                )}
              </div>
            )}

            {/* Actions bar */}
            {(post.allow_reactions || post.allow_comments) && (
              <div className="px-4 py-2.5 border-t border-gray-100 flex items-center gap-0.5 flex-wrap">
                {post.allow_reactions && (
                  <>
                    {(Object.entries(EMOJI_MAP) as [ReactionEmoji, string][]).map(([emoji, glyph]) => (
                      <button key={emoji} onClick={() => handleReact(emoji)}
                        className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[12.5px] transition-colors ${
                          post.my_reaction === emoji
                            ? 'bg-primary-50 text-primary-700 font-semibold'
                            : 'hover:bg-gray-100 text-gray-500'
                        }`} title={emoji}>
                        <span>{glyph}</span>
                        {(post.reaction_counts?.[emoji] ?? 0) > 0 && (
                          <span className="text-[11.5px]">{post.reaction_counts?.[emoji]}</span>
                        )}
                      </button>
                    ))}
                    <div className="h-4 w-px bg-gray-200 mx-1.5 shrink-0" />
                  </>
                )}
                {post.allow_comments && (
                  <button className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors">
                    <MessageCircle size={13} />
                    {commentCount > 0 ? commentCount : 'Comment'}
                  </button>
                )}
                <button onClick={() => setShareOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] text-gray-500 hover:bg-gray-100 transition-colors ml-auto">
                  <Share2 size={13} /> Share
                </button>
              </div>
            )}
          </div>

          {/* ── Comments section ── */}
          {post.allow_comments && (
            <div className="bg-white rounded-xl border border-[#e0e0e0] shadow-sm">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                <h2 className="text-[14px] font-bold text-gray-900">
                  {commentCount > 0
                    ? `${commentCount} Comment${commentCount !== 1 ? 's' : ''}`
                    : 'Comments'}
                </h2>
                {comments.length > 1 && (
                  <button onClick={() => setSortNew(v => !v)}
                    className="flex items-center gap-1 text-[12px] text-gray-500 hover:text-gray-700 transition-colors">
                    {sortNew ? 'Newest first' : 'Oldest first'}
                    <ChevronDown size={12} className={sortNew ? 'rotate-180' : ''} />
                  </button>
                )}
              </div>

              {/* Comment compose */}
              <div className="px-5 py-3.5 border-b border-gray-50">
                <div className="flex items-center gap-2.5">
                  <Avatar
                    name={user ? (`${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.username) : ''}
                    size="sm" src={user?.profile_picture ?? undefined} />
                  <input
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && submitComment()}
                    placeholder="Write a comment…"
                    className="flex-1 px-3.5 py-2 text-[12.5px] border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-300 bg-gray-50 transition-colors" />
                  <button
                    onClick={submitComment}
                    disabled={submitting || !newComment.trim()}
                    className="p-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-xl transition-colors shrink-0">
                    <Send size={13} />
                  </button>
                </div>
              </div>

              {/* Comment list */}
              <div className="px-5 py-4 space-y-4">
                {sortedComments.length === 0 && (
                  <p className="text-[12.5px] text-gray-400 text-center py-3">No comments yet. Be the first!</p>
                )}
                {sortedComments.map(c => {
                  const cName    = `${c.author.first_name ?? ''} ${c.author.last_name ?? ''}`.trim() || c.author.username;
                  const canDel   = user?.id === c.author.id || user?.role === 'superadmin';
                  return (
                    <div key={c.id} className="flex items-start gap-2.5 group">
                      <Link to={`/profiles/${c.author.id}`} className="shrink-0">
                        <Avatar name={cName} size="sm" src={c.author.profile_picture ?? undefined} />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <div className="bg-gray-50 rounded-xl px-3.5 py-2.5">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <Link to={`/profiles/${c.author.id}`}
                              className="text-[12.5px] font-semibold text-gray-800 hover:text-primary-700 transition-colors">
                              {cName}
                            </Link>
                            <span className={`text-[9.5px] font-semibold uppercase tracking-widest px-1.5 py-0.5 rounded-full ${
                              c.author.role === 'mentor' ? 'bg-primary-50 text-primary-500' : 'bg-violet-50 text-violet-500'
                            }`}>
                              {c.author.role === 'superadmin' ? 'Admin' : c.author.role}
                            </span>
                          </div>
                          <p className="text-[13px] text-gray-700 leading-snug whitespace-pre-wrap">{c.body}</p>
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 px-1">
                          <span className="text-[11px] text-gray-400">{relativeTime(c.created_at)}</span>
                        </div>
                      </div>
                      {canDel && (
                        <button onClick={() => deleteComment(c.id)}
                          className="shrink-0 text-gray-200 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all mt-1">
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ══ Sidebar ═══════════════════════════════════════════════════════════ */}
        <div className="hidden lg:flex flex-col gap-4 w-72 shrink-0">

          {/* Post Details */}
          <div className="bg-white rounded-xl border border-[#e0e0e0] shadow-sm p-4">
            <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-3.5">Post Details</h3>
            <div className="space-y-3">
              {workspace ? (
                <div className="flex items-start gap-2.5">
                  <Building2 size={13} className="text-gray-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] text-gray-400 mb-0.5">Posted in</p>
                    <Link to={`/w/${workspace.slug}`}
                      className="text-[13px] font-semibold text-primary-600 hover:underline">
                      {workspace.name}
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5">
                  <Globe size={13} className="text-gray-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] text-gray-400 mb-0.5">Visibility</p>
                    <p className="text-[13px] font-semibold text-gray-700">Global feed</p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2.5">
                <Calendar size={13} className="text-gray-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[11px] text-gray-400 mb-0.5">Posted on</p>
                  <p className="text-[13px] font-semibold text-gray-700">
                    {new Date(post.created_at).toLocaleDateString(undefined, {
                      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Hash size={13} className="text-gray-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[11px] text-gray-400 mb-0.5">Post ID</p>
                  <p className="text-[13px] font-semibold text-gray-700 tabular-nums">#{post.id}</p>
                </div>
              </div>

              {post.post_type !== 'general' && (
                <div className="flex items-start gap-2.5">
                  <Calendar size={13} className="text-green-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] text-gray-400 mb-0.5">Type</p>
                    <span className="text-[12.5px] font-semibold text-green-700 capitalize">{post.post_type}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* People in workspace */}
          {approvedMembers.length > 0 && (
            <div className="bg-white rounded-xl border border-[#e0e0e0] shadow-sm p-4">
              <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-3.5">Members</h3>
              <div className="flex items-center gap-1 flex-wrap">
                {approvedMembers.slice(0, 9).map(m => {
                  const mName = `${m.student.user.first_name ?? ''} ${m.student.user.last_name ?? ''}`.trim() || m.student.user.username;
                  return (
                    <Link key={m.id} to={`/profiles/${m.student.user.id}`} title={mName}>
                      <Avatar name={mName} size="sm" src={m.student.profile_picture ?? undefined}
                        className="ring-2 ring-white" />
                    </Link>
                  );
                })}
                {approvedMembers.length > 9 && (
                  <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center text-[11px] font-semibold text-gray-500">
                    +{approvedMembers.length - 9}
                  </div>
                )}
              </div>
              <p className="text-[11.5px] text-gray-400 mt-2.5">
                {approvedMembers.length} member{approvedMembers.length !== 1 ? 's' : ''}
              </p>
            </div>
          )}

          {/* Related Posts */}
          {related.length > 0 && (
            <div className="bg-white rounded-xl border border-[#e0e0e0] shadow-sm p-4">
              <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-3.5">Related Posts</h3>
              <div className="space-y-3.5">
                {related.map(r => {
                  const rName = `${r.author.first_name ?? ''} ${r.author.last_name ?? ''}`.trim() || r.author.username;
                  return (
                    <Link key={r.id} to={`/feed/${r.id}`} className="block group">
                      <p className="text-[12.5px] font-semibold text-gray-800 group-hover:text-primary-700 transition-colors leading-snug line-clamp-2">
                        {r.title}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <Avatar name={rName} size="xs" src={r.author.profile_picture ?? undefined} />
                        <span className="text-[11px] text-gray-400 truncate">{rName}</span>
                        <span className="text-gray-200 shrink-0">·</span>
                        <span className="text-[11px] text-gray-400 shrink-0">{relativeTime(r.created_at)}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Report */}
          <div className="bg-white rounded-xl border border-[#e0e0e0] shadow-sm p-4">
            <button className="flex items-center gap-2 text-[12.5px] text-gray-400 hover:text-red-500 transition-colors w-full">
              <Flag size={13} /> Report this post
            </button>
          </div>

        </div>
      </div>

      {/* Modals */}
      {editing && (
        <CreatePostModal
          mode="edit"
          initial={post}
          onClose={() => setEditing(false)}
          onSaved={updated => { setPost(updated); setEditing(false); }}
        />
      )}
      {shareOpen && (
        <SharePostModal post={post} onClose={() => setShareOpen(false)} />
      )}
    </div>
  );
}
