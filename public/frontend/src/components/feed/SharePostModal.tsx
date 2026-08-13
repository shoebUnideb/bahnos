import { useState, useEffect, useRef } from 'react';
import { X, Link2, MessageSquare, Check, Search, Hash, Send } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { messagesApi } from '../../api/messages';
import { workspacesApi } from '../../api/workspaces';
import apiClient from '../../api/apiClient';
import type { Conversation, WorkspaceChatChannel, WorkspaceDMConversation } from '../../types';
import type { FeedPost } from '../../types';

interface Props {
  post: FeedPost;
  workspaceId?: number;
  onClose: () => void;
}

type Recipient =
  | { kind: 'global-dm'; userId: number;    name: string; avatar?: string | null }
  | { kind: 'ws-dm';     userId: number;    name: string; avatar?: string | null }
  | { kind: 'channel';   channelId: number; name: string };

function buildHtml(post: FeedPost, message: string): string {
  const postUrl = post.workspace_slug
    ? `${window.location.origin}/w/${post.workspace_slug}/post/${post.id}`
    : `${window.location.origin}/feed/${post.id}`;
  const authorName = (post.author.first_name || post.author.last_name)
    ? `${post.author.first_name ?? ''} ${post.author.last_name ?? ''}`.trim()
    : post.author.username;
  const fullText = post.body.replace(/<[^>]*>/g, '').trim();
  const title    = post.title || fullText.slice(0, 70);
  const excerpt  = post.title
    ? fullText.slice(0, 110)
    : fullText.slice(70, 180);
  const hasMore  = post.title ? fullText.length > 110 : fullText.length > 180;

  const userMsg = message.trim()
    ? `<p style="margin:0 0 10px 0;color:#111827">${message.trim()}</p>`
    : '';

  const imageHtml = post.image
    ? `<img src="${post.image}" style="width:100%;height:130px;object-fit:cover;display:block;border-bottom:1px solid #e5e7eb" />`
    : '';

  return (
    `${userMsg}` +
    `<div style="border:1px solid #e5e7eb;border-radius:10px;max-width:320px;background:#fafafa;display:inline-block;overflow:hidden;vertical-align:top">` +
    `${imageHtml}` +
    `<div style="padding:10px 13px 12px">` +
    `<div style="font-size:10.5px;color:#9ca3af;margin-bottom:4px">${authorName}</div>` +
    `<div style="font-size:13px;font-weight:700;color:#111827;margin-bottom:5px;line-height:1.35">${title}</div>` +
    (excerpt ? `<div style="font-size:12px;color:#6b7280;margin-bottom:9px;line-height:1.45">${excerpt}${hasMore ? '…' : ''}</div>` : '') +
    `<a href="${postUrl}" style="font-size:11px;color:#6366f1;word-break:break-all;text-decoration:none">${postUrl}</a>` +
    `</div>` +
    `</div>`
  );
}

export default function SharePostModal({ post, workspaceId, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [globalConvs, setGlobalConvs]   = useState<Conversation[]>([]);
  const [wsChannels, setWsChannels]     = useState<WorkspaceChatChannel[]>([]);
  const [wsDms, setWsDms]               = useState<WorkspaceDMConversation[]>([]);
  const [loading, setLoading]           = useState(true);
  const [search, setSearch]             = useState('');
  const [message, setMessage]           = useState('');
  const [copied, setCopied]             = useState(false);
  const [selected, setSelected]         = useState<Recipient | null>(null);
  const [sending, setSending]           = useState(false);
  const [sent, setSent]                 = useState(false);

  const postTitle = post.title || post.body.replace(/<[^>]*>/g, '').trim().slice(0, 60) || 'Post';
  const postUrl   = post.workspace_slug
    ? `${window.location.origin}/w/${post.workspace_slug}/post/${post.id}`
    : `${window.location.origin}/feed/${post.id}`;

  useEffect(() => {
    const fetches: Promise<void>[] = [
      messagesApi.getConversations().then(setGlobalConvs).catch(() => {}),
    ];
    if (workspaceId) {
      fetches.push(
        workspacesApi.getChannels(workspaceId).then(setWsChannels).catch(() => {}),
        workspacesApi.getDMConversations(workspaceId).then(setWsDms).catch(() => {}),
      );
    }
    Promise.all(fetches).finally(() => setLoading(false));
  }, [workspaceId]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const recipients: Recipient[] = [
    ...wsChannels
      .filter(c => !c.is_archived)
      .map(c => ({ kind: 'channel' as const, channelId: c.id, name: c.name })),
    ...wsDms.map(d => {
      const name = [d.user.first_name, d.user.last_name].filter(Boolean).join(' ') || d.user.username;
      return { kind: 'ws-dm' as const, userId: d.user.id, name, avatar: d.user.profile_picture };
    }),
    ...globalConvs.map(c => {
      const name = `${c.user.first_name ?? ''} ${c.user.last_name ?? ''}`.trim() || c.user.username;
      return { kind: 'global-dm' as const, userId: c.user.id, name, avatar: c.user.profile_picture };
    }),
  ].filter(r => r.name.toLowerCase().includes(search.toLowerCase()));

  const handleSend = async () => {
    if (!selected) return;
    setSending(true);
    try {
      const html = buildHtml(post, message);
      if (selected.kind === 'channel' && workspaceId) {
        await apiClient.initCsrf();
        const fd = new FormData();
        fd.append('body', html);
        fd.append('message_type', 'text');
        await workspacesApi.sendChannelMessage(workspaceId, selected.channelId, fd);
      } else if (selected.kind === 'ws-dm' && workspaceId) {
        await apiClient.initCsrf();
        const fd = new FormData();
        fd.append('body', html);
        await workspacesApi.sendDMMessage(workspaceId, selected.userId, fd);
      } else if (selected.kind === 'global-dm') {
        const body = message.trim() ? `${message.trim()}\n${postTitle}\n${postUrl}` : `${postTitle}\n${postUrl}`;
        await messagesApi.send(selected.userId, body);
      }
      setSent(true);
      setTimeout(onClose, 900);
    } finally { setSending(false); }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(postUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const excerpt = post.body.replace(/<[^>]*>/g, '').trim();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center"
      onClick={e => { if (!ref.current?.contains(e.target as Node)) onClose(); }}
    >
      <div ref={ref} className="bg-white rounded-2xl shadow-2xl w-[380px] max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-[14px] font-semibold text-gray-800">Share post</h3>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center hover:bg-gray-100 rounded-lg text-gray-400">
            <X size={15} />
          </button>
        </div>

        {/* Post preview */}
        <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
          <p className="text-[11px] text-gray-400 mb-0.5">
            {(post.author.first_name || post.author.last_name)
              ? `${post.author.first_name ?? ''} ${post.author.last_name ?? ''}`.trim()
              : post.author.username}
          </p>
          <p className="text-[13px] font-semibold text-gray-800 line-clamp-1">{postTitle}</p>
          {excerpt && <p className="text-[11.5px] text-gray-500 mt-0.5 line-clamp-2">{excerpt}</p>}
        </div>

        {/* Copy link */}
        <div className="px-5 py-3 border-b border-gray-100">
          <button
            onClick={copyLink}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors text-left"
          >
            <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
              {copied ? <Check size={14} className="text-green-500" /> : <Link2 size={14} className="text-gray-500" />}
            </div>
            <div>
              <p className="text-[13px] font-medium text-gray-800">{copied ? 'Link copied!' : 'Copy link'}</p>
              <p className="text-[11px] text-gray-400 truncate max-w-[260px]">{postUrl}</p>
            </div>
          </button>
        </div>

        {/* Optional message */}
        <div className="px-5 pt-3 pb-2 shrink-0">
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Add a message… (optional)"
            rows={2}
            className="w-full text-[12.5px] border border-gray-200 rounded-lg px-3 py-2 resize-none outline-none focus:ring-2 focus:ring-primary-300 text-gray-700 placeholder-gray-400 mb-2"
          />
          <div className="flex items-center gap-2 mb-2">
            <MessageSquare size={13} className="text-gray-400" />
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Send to chat</span>
          </div>
          <div className="relative">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search channels or people…"
              className="w-full pl-7 pr-3 py-1.5 text-[12px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-300"
            />
          </div>
        </div>

        {/* Recipient list */}
        <div className="flex-1 overflow-y-auto pb-2">
          {loading ? (
            <p className="text-[12px] text-gray-400 text-center py-4">Loading…</p>
          ) : recipients.length === 0 ? (
            <p className="text-[12px] text-gray-400 text-center py-4">No channels or conversations found.</p>
          ) : (
            recipients.map(r => {
              const key = r.kind === 'channel' ? `ch-${r.channelId}` : `${r.kind}-${r.userId}`;
              const isSelected = selected && (
                (r.kind === 'channel' && selected.kind === 'channel' && r.channelId === selected.channelId) ||
                (r.kind !== 'channel' && selected.kind !== 'channel' && r.userId === selected.userId && r.kind === selected.kind)
              );
              return (
                <button
                  key={key}
                  onClick={() => setSelected(r)}
                  className={`w-full flex items-center gap-3 px-5 py-2 transition-colors text-left ${
                    isSelected ? 'bg-primary-50' : 'hover:bg-gray-50'
                  }`}
                >
                  {r.kind === 'channel' ? (
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                      <Hash size={13} className="text-gray-500" />
                    </div>
                  ) : (
                    <Avatar src={(r as { avatar?: string | null }).avatar ?? undefined} name={r.name} size="sm" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className={`text-[13px] font-medium truncate ${isSelected ? 'text-primary-700' : 'text-gray-800'}`}>
                      {r.kind === 'channel' ? `#${r.name}` : r.name}
                    </p>
                    <p className="text-[11px] text-gray-400">
                      {r.kind === 'channel' ? 'Channel' : r.kind === 'ws-dm' ? 'Workspace DM' : 'Direct message'}
                    </p>
                  </div>
                  {isSelected && <Check size={14} className="text-primary-600 shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 text-[12px] text-gray-500 hover:text-gray-700 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSend}
            disabled={!selected || sending || sent}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-[12px] font-semibold rounded-lg transition-colors"
          >
            {sent ? 'Sent!' : <><Send size={12} /> {sending ? 'Sending…' : 'Share'}</>}
          </button>
        </div>
      </div>
    </div>
  );
}
