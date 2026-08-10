import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Pin, MoreHorizontal, EyeOff, Eye, Pencil, Trash2,
  MessageCircle, Calendar, MapPin, ExternalLink, Send,
  Bookmark, Share2, ChevronDown, ChevronUp, Link2, Flag, Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { feedApi } from '../../api/feed';
import { opportunitiesApi } from '../../api/opportunities';
import apiClient from '../../api/apiClient';
import { relativeTime } from '../../utils/time';
import Avatar from '../ui/Avatar';
import type { FeedPost, FeedComment, ReactionEmoji } from '../../types';
import SharePostModal from './SharePostModal';

const EMOJI_MAP: Record<ReactionEmoji, string> = {
  like:      '👍',
  love:      '❤️',
  clap:      '👏',
  fire:      '🔥',
  celebrate: '🎉',
};

interface Props {
  post: FeedPost;
  onUpdate: (p: FeedPost) => void;
  onDelete: (id: number) => void;
  onEdit:   (p: FeedPost) => void;
  initialExpanded?: boolean;
  onOpen?: (id: number) => void;
  initialShowComments?: boolean;
  targetCommentId?: number;
  onCommentLink?: (postId: number, commentId: number) => void;
}

export default function PostCard({ post, onUpdate, onDelete, onEdit, initialExpanded, onOpen, initialShowComments, targetCommentId, onCommentLink }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [menuOpen,          setMenuOpen]          = useState(false);
  const [expanded,          setExpanded]          = useState(initialExpanded ?? false);
  const [showComments,      setShowComments]      = useState(initialShowComments ?? false);
  const [showShare,         setShowShare]         = useState(false);
  const [comments,          setComments]          = useState<FeedComment[]>(post.comments ?? []);
  const [commentCount,      setCommentCount]      = useState(post.comment_count);
  const [commentsLoaded,    setCommentsLoaded]    = useState(!!post.comments);
  const [newComment,        setNewComment]        = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [isFlagged,         setIsFlagged]         = useState(post.is_flagged ?? false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Opportunity state
  const [showApplyForm,       setShowApplyForm]       = useState(false);
  const [applyAnswers,        setApplyAnswers]         = useState<Record<number, string>>({});
  const [applySubmitting,     setApplySubmitting]      = useState(false);
  const [applyError,          setApplyError]           = useState('');
  const [myOppStatus,         setMyOppStatus]          = useState<string | null>(post.my_opp_status ?? null);
  const [oppAppCount,         setOppAppCount]          = useState(post.opp_application_count ?? 0);

  // Org follow state
  const [isFollowing,  setIsFollowing]  = useState(post.author.org?.is_following ?? false);
  const [followBusy,   setFollowBusy]   = useState(false);

  const isAuthor  = user?.id === post.author.id;
  const isAdmin   = user?.role === 'admin';
  const canManage = isAuthor || isAdmin;

  const bodyText = post.body ? post.body.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() : '';
  const hasLongBody = bodyText.length > 240;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Auto-load comments on mount when opened via deep link
  useEffect(() => {
    if (!initialShowComments || commentsLoaded) return;
    feedApi.getComments(post.id).then(data => {
      setComments(data);
      setCommentsLoaded(true);
    }).catch(() => {});
  }, []);

  // Scroll to targeted comment once comments are visible and loaded
  useEffect(() => {
    if (!targetCommentId || !showComments || comments.length === 0) return;
    const el = document.getElementById(`comment-${targetCommentId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('bg-primary-50');
      setTimeout(() => el.classList.remove('bg-primary-50'), 2000);
    }
  }, [targetCommentId, showComments, comments]);

  const handleReact = async (emoji: ReactionEmoji) => {
    await apiClient.initCsrf();
    if (post.my_reaction === emoji) {
      await feedApi.unreact(post.id);
      onUpdate({
        ...post,
        my_reaction: null,
        reaction_counts: { ...post.reaction_counts, [emoji]: Math.max(0, post.reaction_counts[emoji] - 1) },
      });
    } else {
      const prev = post.my_reaction;
      await feedApi.react(post.id, emoji);
      const counts = { ...post.reaction_counts, [emoji]: post.reaction_counts[emoji] + 1 };
      if (prev) counts[prev] = Math.max(0, counts[prev] - 1);
      onUpdate({ ...post, my_reaction: emoji, reaction_counts: counts });
    }
  };

  const loadComments = async () => {
    if (!commentsLoaded) {
      const data = await feedApi.getComments(post.id);
      setComments(data);
      setCommentsLoaded(true);
    }
    setShowComments(v => { if (!v) onOpen?.(post.id); return !v; });
  };

  const submitComment = async () => {
    if (!newComment.trim()) return;
    setSubmittingComment(true);
    try {
      await apiClient.initCsrf();
      const c = await feedApi.addComment(post.id, newComment.trim());
      setComments(prev => [...prev, c]);
      setCommentCount(n => n + 1);
      setNewComment('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const deleteComment = async (cid: number) => {
    await apiClient.initCsrf();
    await feedApi.deleteComment(post.id, cid);
    setComments(prev => prev.filter(c => c.id !== cid));
    setCommentCount(n => Math.max(0, n - 1));
  };

  const handlePin = async () => {
    setMenuOpen(false);
    onUpdate(await feedApi.pin(post.id));
  };

  const handleHide = async () => {
    setMenuOpen(false);
    onUpdate(await feedApi.hide(post.id));
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    if (!confirm('Delete this post?')) return;
    await apiClient.initCsrf();
    await feedApi.delete(post.id);
    onDelete(post.id);
  };

  const handleBookmark = async () => {
    await apiClient.initCsrf();
    if (post.is_bookmarked) {
      await feedApi.unbookmark(post.id);
      onUpdate({ ...post, is_bookmarked: false });
    } else {
      await feedApi.bookmark(post.id);
      onUpdate({ ...post, is_bookmarked: true });
    }
  };

  const handleFlag = async () => {
    setMenuOpen(false);
    await apiClient.initCsrf();
    if (isFlagged) {
      await feedApi.unflag(post.id);
      setIsFlagged(false);
    } else {
      await feedApi.flag(post.id, 'other');
      setIsFlagged(true);
    }
  };

  const handleApply = async () => {
    setApplyError('');
    for (const f of post.opp_fields ?? []) {
      if (f.required && !applyAnswers[f.id]?.trim()) {
        setApplyError(`"${f.label}" is required.`); return;
      }
    }
    setApplySubmitting(true);
    try {
      await apiClient.initCsrf();
      const answers = Object.entries(applyAnswers).map(([fid, val]) => ({ field_id: Number(fid), value: val }));
      await feedApi.apply(post.id, answers);
      setMyOppStatus('pending');
      setShowApplyForm(false);
      setOppAppCount(c => c + 1);
    } catch {
      setApplyError('Failed to submit. Please try again.');
    } finally {
      setApplySubmitting(false);
    }
  };

  const handleFollow = async () => {
    if (!post.author.org || followBusy) return;
    setFollowBusy(true);
    try {
      if (isFollowing) {
        await opportunitiesApi.unfollowOrg(post.author.org.slug);
        setIsFollowing(false);
      } else {
        await opportunitiesApi.followOrg(post.author.org.slug);
        setIsFollowing(true);
      }
    } finally {
      setFollowBusy(false);
    }
  };

  const authorName = `${post.author.first_name ?? ''} ${post.author.last_name ?? ''}`.trim() || post.author.username;
  const postedIn   = post.tags_list[0] ?? (post.post_type !== 'general' ? post.post_type : null);
  const totalReactions = Object.values(post.reaction_counts).reduce((a, b) => a + b, 0);
  const topEmojis = (Object.entries(EMOJI_MAP) as [ReactionEmoji, string][])
    .filter(([e]) => post.reaction_counts[e] > 0)
    .sort(([a], [b]) => post.reaction_counts[b] - post.reaction_counts[a])
    .slice(0, 3)
    .map(([, g]) => g);

  return (
    <>
    <div id={`post-${post.id}`} className={`backdrop-blur-sm bg-white/80 rounded-2xl border shadow-sm transition-shadow hover:shadow-md ${post.is_hidden ? 'border-amber-200/60 opacity-75' : 'border-gray-200'}`}>

      {/* ── Header ────────────────────────────────────────────── */}
      <div className="flex items-start justify-between px-5 pt-4 pb-3">
        <div className="flex items-center gap-3">
          {post.author.org ? (
            <Link to={`/opportunities/orgs/${post.author.org.slug}`}>
              <Avatar src={post.author.profile_picture ?? undefined} name={authorName} size="md" />
            </Link>
          ) : (
            <Avatar src={post.author.profile_picture ?? undefined} name={authorName} size="md" />
          )}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              {post.author.org ? (
                <Link
                  to={`/opportunities/orgs/${post.author.org.slug}`}
                  className="text-[13.5px] font-bold text-gray-900 hover:text-primary-700 transition-colors"
                >
                  {authorName}
                </Link>
              ) : (
                <p className="text-[13.5px] font-bold text-gray-900">{authorName}</p>
              )}
              {post.author.org ? (
                <Link
                  to={`/opportunities/orgs/${post.author.org.slug}`}
                  className="flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full hover:bg-emerald-100 transition-colors"
                >
                  {post.author.org.logo && (
                    <img src={post.author.org.logo} alt="" className="w-3 h-3 rounded-full object-cover shrink-0" />
                  )}
                  {post.author.org.name}
                </Link>
              ) : (
                <span className={`text-[10px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full ${
                  post.author.role === 'organisation' ? 'bg-primary-50 text-primary-600' : 'bg-violet-50 text-violet-600'
                }`}>
                  {post.author.role === 'admin' ? 'Admin' : post.author.role}
                </span>
              )}
              {post.author.org && !isAuthor && (
                <button
                  onClick={handleFollow}
                  disabled={followBusy}
                  className={[
                    'text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors disabled:opacity-60',
                    isFollowing
                      ? 'bg-primary-50 text-primary-700 border-primary-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                      : 'bg-white text-gray-500 border-gray-300 hover:bg-primary-50 hover:text-primary-700 hover:border-primary-200',
                  ].join(' ')}
                >
                  {isFollowing ? 'Following' : '+ Follow'}
                </button>
              )}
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
              {post.post_type === 'opportunity' && (
                <span className="text-[10px] font-semibold text-violet-700 bg-violet-50 px-2 py-0.5 rounded-full">Opportunity</span>
              )}
            </div>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {relativeTime(post.created_at)}
              {postedIn && <> · <span className="text-primary-500">#{postedIn}</span></>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            onClick={handleBookmark}
            title={post.is_bookmarked ? 'Remove bookmark' : 'Bookmark'}
            className={`p-1.5 rounded-md transition-colors ${post.is_bookmarked ? 'text-primary-600' : 'text-gray-300 hover:text-gray-500'}`}
          >
            <Bookmark size={15} fill={post.is_bookmarked ? 'currentColor' : 'none'} />
          </button>

          {(canManage || !isAuthor) && (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen(v => !v)}
                className="p-1.5 text-gray-300 hover:text-gray-600 rounded-md hover:bg-gray-100 transition-colors"
              >
                <MoreHorizontal size={15} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-1">
                  {isAuthor && (
                    <button onClick={() => { setMenuOpen(false); onEdit(post); }} className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50">
                      <Pencil size={13} /> Edit post
                    </button>
                  )}
                  {isAdmin && (
                    <button onClick={handlePin} className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50">
                      <Pin size={13} /> {post.is_pinned ? 'Unpin' : 'Pin to top'}
                    </button>
                  )}
                  {isAdmin && (
                    <button onClick={handleHide} className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50">
                      {post.is_hidden ? <Eye size={13} /> : <EyeOff size={13} />}
                      {post.is_hidden ? 'Unhide' : 'Hide post'}
                    </button>
                  )}
                  {canManage && (
                    <button onClick={handleDelete} className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] text-red-500 hover:bg-red-50">
                      <Trash2 size={13} /> Delete post
                    </button>
                  )}
                  {!isAuthor && (
                    <button onClick={handleFlag} className={`w-full flex items-center gap-2 px-3 py-2 text-[12.5px] hover:bg-orange-50 ${isFlagged ? 'text-orange-500' : 'text-gray-600 hover:text-orange-600'}`}>
                      <Flag size={13} fill={isFlagged ? 'currentColor' : 'none'} />
                      {isFlagged ? 'Unflag post' : 'Report post'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Content ───────────────────────────────────────────── */}
      <div className="px-5 pb-3">
        <h3 className="text-[15px] font-bold text-gray-900 mb-2 leading-snug">{post.title}</h3>

        {/* Body */}
        {post.body && (
          <div>
            <div
              className={`post-body text-[13px] text-gray-600 leading-relaxed prose prose-sm max-w-none ${!expanded && hasLongBody ? 'line-clamp-4' : ''}`}
              dangerouslySetInnerHTML={{ __html: post.body }}
            />
            {hasLongBody && (
              <button
                onClick={() => { setExpanded(v => { if (!v) onOpen?.(post.id); return !v; }); }}
                className="flex items-center gap-1 mt-1.5 text-[12px] font-medium text-primary-600 hover:text-primary-700 transition-colors"
              >
                {expanded
                  ? <><ChevronUp size={12} /> See less</>
                  : <><ChevronDown size={12} /> See more</>
                }
              </button>
            )}
          </div>
        )}

        {/* Image — full width below text */}
        {post.image && (
          <img
            src={post.image}
            alt=""
            className="w-full max-h-80 object-cover rounded-xl mt-3"
          />
        )}

        {/* Link card */}
        {post.link_url && (
          <a
            href={post.link_url}
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex items-center gap-2 px-3 py-2.5 bg-gray-50 border border-gray-100 rounded-lg text-[12.5px] text-primary-600 hover:bg-gray-100 transition-colors"
          >
            <ExternalLink size={13} className="shrink-0" />
            <span className="truncate">{post.link_title || post.link_url}</span>
          </a>
        )}

        {/* Event details */}
        {post.post_type === 'event' && (post.event_date || post.event_location) && (
          <div className="mt-3 flex flex-wrap gap-4 px-3 py-2.5 bg-green-50 border border-green-100 rounded-lg">
            {post.event_date && (
              <div className="flex items-center gap-1.5 text-[12px] text-green-800">
                <Calendar size={12} />
                {new Date(post.event_date).toLocaleString(undefined, {
                  weekday: 'short', month: 'short', day: 'numeric',
                  hour: '2-digit', minute: '2-digit',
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

        {/* Tags */}
        {post.tags_list.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {post.tags_list.map(t => (
              <span key={t} className="px-2 py-0.5 bg-gray-100 text-gray-500 text-[11px] rounded-md">#{t}</span>
            ))}
          </div>
        )}
      </div>

      {/* ── Opportunity section ──────────────────────────────── */}
      {post.post_type === 'opportunity' && (
        <div className="px-5 pb-4">
          {/* Deadline */}
          {post.opp_deadline && (
            <div className="flex items-center gap-1.5 text-[12px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mb-3">
              <Calendar size={12} className="shrink-0" />
              Applications close: {new Date(post.opp_deadline + 'T00:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          )}
          {/* Meta row */}
          <div className="flex items-center gap-3 text-[12px] text-gray-400 mb-3">
            <span>{(post.opp_fields ?? []).length} question{(post.opp_fields ?? []).length !== 1 ? 's' : ''}</span>
            {isAuthor && <span>· {oppAppCount} applicant{oppAppCount !== 1 ? 's' : ''}</span>}
          </div>
          {/* Action row */}
          <div className="border-t border-gray-100 pt-3">
            {isAuthor ? (
              <button
                onClick={() => navigate(`/opportunities/applications/${post.id}`)}
                className="flex items-center gap-1.5 text-[13px] font-semibold text-primary-600 hover:text-primary-700 transition-colors"
              >
                <Users size={14} />
                Manage applications ({oppAppCount})
              </button>
            ) : myOppStatus ? (
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-gray-500 font-medium">Your application:</span>
                <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full capitalize ${
                  myOppStatus === 'accepted'     ? 'bg-green-100 text-green-700'  :
                  myOppStatus === 'rejected'     ? 'bg-red-100 text-red-600'     :
                  myOppStatus === 'shortlisted'  ? 'bg-blue-100 text-blue-700'   :
                  'bg-gray-100 text-gray-600'
                }`}>{myOppStatus}</span>
              </div>
            ) : (
              <button
                onClick={() => setShowApplyForm(v => !v)}
                className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold rounded-xl transition-colors"
              >
                <Send size={13} /> {showApplyForm ? 'Cancel' : 'Apply Now'}
              </button>
            )}
          </div>

          {/* Inline apply form */}
          {showApplyForm && !myOppStatus && !isAuthor && (
            <div className="mt-4 bg-gray-50 rounded-xl border border-gray-200 p-4 space-y-3">
              <h4 className="text-[13px] font-bold text-gray-800">Application form</h4>
              {(post.opp_fields ?? []).length === 0 && (
                <p className="text-[12px] text-gray-400">No questions required — just click submit.</p>
              )}
              {(post.opp_fields ?? []).map(field => (
                <div key={field.id}>
                  <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                    {field.label} {field.required && <span className="text-red-400">*</span>}
                  </label>
                  {field.field_type === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={applyAnswers[field.id] ?? ''}
                      onChange={e => setApplyAnswers(p => ({ ...p, [field.id]: e.target.value }))}
                      className="w-full px-3 py-2 text-[12.5px] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none bg-white"
                    />
                  ) : field.field_type === 'select' ? (
                    <select
                      value={applyAnswers[field.id] ?? ''}
                      onChange={e => setApplyAnswers(p => ({ ...p, [field.id]: e.target.value }))}
                      className="w-full px-3 py-2 text-[12.5px] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
                    >
                      <option value="">Select…</option>
                      {field.options.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input
                      type={field.field_type === 'url' ? 'url' : 'text'}
                      value={applyAnswers[field.id] ?? ''}
                      onChange={e => setApplyAnswers(p => ({ ...p, [field.id]: e.target.value }))}
                      className="w-full px-3 py-2 text-[12.5px] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
                    />
                  )}
                </div>
              ))}
              {applyError && <p className="text-[12px] text-red-500">{applyError}</p>}
              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleApply}
                  disabled={applySubmitting}
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[13px] font-semibold rounded-xl transition-colors"
                >
                  {applySubmitting ? 'Submitting…' : 'Submit Application'}
                </button>
                <button
                  onClick={() => setShowApplyForm(false)}
                  className="px-4 py-2 text-[13px] text-gray-600 border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Reactions summary + Actions bar ─────────────────── */}
      {(post.allow_reactions || post.allow_comments) && (
        <div className="border-t border-gray-100/80">

          {/* Reaction summary line */}
          {(totalReactions > 0 || commentCount > 0) && (
            <div className="px-5 pt-2.5 pb-1 flex items-center gap-2 text-[12px] text-gray-400">
              {topEmojis.length > 0 && (
                <span className="flex items-center gap-0.5">
                  {topEmojis.map((g, i) => <span key={i}>{g}</span>)}
                </span>
              )}
              {totalReactions > 0 && <span>{totalReactions} reaction{totalReactions !== 1 ? 's' : ''}</span>}
              {totalReactions > 0 && commentCount > 0 && <span>·</span>}
              {commentCount > 0 && <span>{commentCount} comment{commentCount !== 1 ? 's' : ''}</span>}
            </div>
          )}

          {/* Action buttons row */}
          <div className="px-3 py-1.5 flex items-center gap-0.5">
            {post.allow_reactions && (
              <div className="flex items-center gap-0.5 flex-1">
                {(Object.entries(EMOJI_MAP) as [ReactionEmoji, string][]).map(([emoji, glyph]) => (
                  <button
                    key={emoji}
                    onClick={() => handleReact(emoji)}
                    className={[
                      'flex items-center gap-1 px-2 py-1.5 rounded-xl text-[13px] transition-all',
                      post.my_reaction === emoji
                        ? 'bg-primary-50 text-primary-700 font-semibold scale-110'
                        : 'hover:bg-gray-100/80 text-gray-500 hover:scale-110',
                    ].join(' ')}
                    title={emoji}
                  >
                    <span>{glyph}</span>
                    {post.reaction_counts[emoji] > 0 && (
                      <span className="text-[11px]">{post.reaction_counts[emoji]}</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-0.5 shrink-0">
              {post.allow_comments && (
                <button
                  onClick={loadComments}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium transition-colors ${showComments ? 'bg-gray-100 text-gray-800' : 'text-gray-500 hover:bg-gray-100/80'}`}
                >
                  <MessageCircle size={14} />
                  Comment
                </button>
              )}
              <button
                onClick={() => setShowShare(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-gray-500 hover:bg-gray-100/80 transition-colors"
              >
                <Share2 size={14} /> Share
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Comments ──────────────────────────────────────────── */}
      {showComments && (
        <div className="px-5 py-3 border-t border-gray-100/80 space-y-3">
          {comments.length === 0 && (
            <p className="text-[12px] text-gray-400 text-center">No comments yet.</p>
          )}
          {comments.map(c => {
            const cName = `${c.author.first_name ?? ''} ${c.author.last_name ?? ''}`.trim() || c.author.username;
            const canDelete = user?.id === c.author.id || user?.role === 'admin';
            return (
              <div key={c.id} id={`comment-${c.id}`} className="group flex items-start gap-2.5 rounded-xl transition-colors">
                <Avatar src={c.author.profile_picture ?? undefined} name={cName} size="sm" />
                <div className="flex-1 min-w-0 bg-gray-50/80 rounded-xl px-3 py-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[12px] font-semibold text-gray-800">{cName}</span>
                    <span className="text-[11px] text-gray-400">{relativeTime(c.created_at)}</span>
                  </div>
                  <p className="text-[12.5px] text-gray-700 leading-snug whitespace-pre-wrap">{c.body}</p>
                </div>
                <div className="shrink-0 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity mt-1.5">
                  {onCommentLink && (
                    <button
                      onClick={() => onCommentLink(post.id, c.id)}
                      title="Copy link to comment"
                      className="text-gray-300 hover:text-primary-500 transition-colors"
                    >
                      <Link2 size={11} />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => deleteComment(c.id)}
                      className="text-gray-300 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <div className="flex items-center gap-2 pt-1">
            <input
              value={newComment}
              onChange={e => setNewComment(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && submitComment()}
              placeholder="Add a comment…"
              className="flex-1 px-3.5 py-2 text-[12.5px] border border-gray-200/80 bg-gray-50/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 focus:bg-white transition-colors"
            />
            <button
              onClick={submitComment}
              disabled={submittingComment || !newComment.trim()}
              className="px-3 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-xl transition-colors"
            >
              <Send size={13} />
            </button>
          </div>
        </div>
      )}
    </div>

    {showShare && <SharePostModal post={post} onClose={() => setShowShare(false)} />}
    </>
  );
}
