import { useState, useEffect, useRef } from 'react';
import { X, Link2, MessageSquare, Check, Search } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { messagesApi } from '../../api/messages';
import type { Conversation } from '../../types';
import type { FeedPost } from '../../types';

interface Props {
  post: FeedPost;
  onClose: () => void;
}

export default function SharePostModal({ post, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading]             = useState(true);
  const [search, setSearch]               = useState('');
  const [copied, setCopied]               = useState(false);
  const [sentTo, setSentTo]               = useState<number | null>(null);

  const postUrl = `${window.location.origin}/feed/${post.id}`;
  const postTitle = post.title || (post.body ? post.body.replace(/<[^>]*>/g, '').trim().slice(0, 60) : 'a post');

  useEffect(() => {
    messagesApi.getConversations()
      .then(setConversations)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const copyLink = () => {
    navigator.clipboard.writeText(postUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sendToConversation = async (conv: Conversation) => {
    if (sentTo === conv.user.id) return;
    const body = `${postTitle ? `"${postTitle}"\n` : ''}${postUrl}`;
    await messagesApi.send(conv.user.id, body);
    setSentTo(conv.user.id);
    setTimeout(onClose, 1200);
  };

  const filtered = conversations.filter(c => {
    const name = `${c.user.first_name ?? ''} ${c.user.last_name ?? ''}`.trim() || c.user.username;
    return name.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center"
      onClick={e => { if (!ref.current?.contains(e.target as Node)) onClose(); }}
    >
      <div ref={ref} className="bg-white rounded-2xl shadow-2xl w-[380px] max-h-[70vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-[14px] font-semibold text-gray-800">Share post</h3>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center hover:bg-gray-100 rounded-lg text-gray-400">
            <X size={15} />
          </button>
        </div>

        {/* Post preview */}
        <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
          <p className="text-[11px] text-gray-400 mb-0.5">Post</p>
          <p className="text-[12.5px] text-gray-700 line-clamp-2">{postTitle || '(no title)'}</p>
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

        {/* Send via message */}
        <div className="px-5 pt-3 pb-2 shrink-0">
          <div className="flex items-center gap-2 mb-2">
            <MessageSquare size={13} className="text-gray-400" />
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Send in message</span>
          </div>
          <div className="relative">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search conversations…"
              className="w-full pl-7 pr-3 py-1.5 text-[12px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-300"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pb-2">
          {loading ? (
            <p className="text-[12px] text-gray-400 text-center py-4">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-[12px] text-gray-400 text-center py-4">No conversations found.</p>
          ) : (
            filtered.map(c => {
              const name = `${c.user.first_name ?? ''} ${c.user.last_name ?? ''}`.trim() || c.user.username;
              const isSent = sentTo === c.user.id;
              return (
                <button
                  key={c.user.id}
                  onClick={() => sendToConversation(c)}
                  className="w-full flex items-center gap-3 px-5 py-2 hover:bg-gray-50 transition-colors text-left"
                >
                  <Avatar src={c.user.profile_picture ?? undefined} name={name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-gray-800 truncate">{name}</p>
                    <p className="text-[11px] text-gray-400 capitalize">{c.user.role}</p>
                  </div>
                  {isSent && <Check size={14} className="text-green-500 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
