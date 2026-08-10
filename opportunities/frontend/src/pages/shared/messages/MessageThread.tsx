import { useState, useRef, useEffect } from 'react';
import { FileText, CheckCheck, Download, Smile, Reply, Star, MoreHorizontal, Copy, Pencil, Trash2, Forward } from 'lucide-react';
import Avatar from '../../../components/ui/Avatar';
import type { Message } from '../../../types';
import { formatTime, formatDateLabel } from './messagesUtils';
import { useLongPress } from '../../../hooks/useLongPress';

const EMOJIS = ['👍','❤️','😂','😮','😢','😡','🔥','🎉','👏','🙏','💯','😍','🤔','👀','✅','🚀'];

type CurrentUser = {
  id: number;
  first_name?: string | null;
  last_name?: string | null;
  username?: string;
  profile_picture?: string | null;
} | null;

interface MessageThreadProps {
  grouped: [string, Message[]][];
  loading: boolean;
  currentUser: CurrentUser;
  selectedName: string;
  scrollRef: React.RefObject<HTMLDivElement>;
  onEdit?: (msgId: number, body: string) => void;
  onUnsend?: (msgId: number) => void;
  onReact?: (msgId: number, emoji: string) => void;
  onStar?: (msgId: number) => void;
  onReply?: (msg: Message) => void;
  onForward?: (msg: Message) => void;
}

function EmojiPicker({ onPick, onClose }: { onPick: (e: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);
  return (
    <div ref={ref} className="absolute z-50 bottom-full mb-1 bg-white border border-gray-200 rounded-xl shadow-lg p-1.5 flex flex-wrap gap-0.5 w-[200px]">
      {EMOJIS.map(e => (
        <button key={e} onClick={() => { onPick(e); onClose(); }}
          className="w-8 h-8 flex items-center justify-center text-[16px] hover:bg-gray-100 rounded-lg transition-colors">
          {e}
        </button>
      ))}
    </div>
  );
}

function CtxMenu({ x, y, items, onClose }: { x: number; y: number; items: { label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean }[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);
  return (
    <div ref={ref} style={{ position: 'fixed', top: y, left: x, zIndex: 9999 }}
      className="bg-white border border-gray-200 rounded-xl shadow-xl py-1 min-w-[160px]">
      {items.map(item => (
        <button key={item.label} onClick={() => { item.onClick(); onClose(); }}
          className={`w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] hover:bg-gray-50 transition-colors ${item.danger ? 'text-red-500' : 'text-gray-700'}`}>
          {item.icon}{item.label}
        </button>
      ))}
    </div>
  );
}

interface BubbleProps {
  msg: Message;
  isMe: boolean;
  msgName: string;
  prevSame: boolean;
  currentUser: CurrentUser;
  onEdit?: (msgId: number, body: string) => void;
  onUnsend?: (msgId: number) => void;
  onReact?: (msgId: number, emoji: string) => void;
  onStar?: (msgId: number) => void;
  onReply?: (msg: Message) => void;
  onForward?: (msg: Message) => void;
}

function MessageBubble({ msg, isMe, msgName, prevSame, onEdit, onUnsend, onReact, onStar, onReply, onForward }: BubbleProps) {
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(msg.body);
  const [showEmoji, setShowEmoji] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (editing) editRef.current?.focus(); }, [editing]);

  const longPress = useLongPress((x, y) => {
    if (!msg.is_deleted) setCtxMenu({ x, y });
  });

  const commitEdit = () => {
    if (editBody.trim() && editBody !== msg.body) onEdit?.(msg.id, editBody.trim());
    setEditing(false);
  };

  const contextItems = [
    ...(!msg.is_deleted ? [{ label: 'Copy text', icon: <Copy size={13} />, onClick: () => navigator.clipboard.writeText(msg.body) }] : []),
    { label: 'Reply', icon: <Reply size={13} />, onClick: () => onReply?.(msg) },
    { label: msg.is_starred ? 'Unstar' : 'Star', icon: <Star size={13} />, onClick: () => onStar?.(msg.id) },
    { label: 'Forward', icon: <Forward size={13} />, onClick: () => onForward?.(msg) },
    ...(isMe && !msg.is_deleted ? [{ label: 'Edit', icon: <Pencil size={13} />, onClick: () => { setEditBody(msg.body); setEditing(true); } }] : []),
    ...(isMe ? [{ label: 'Unsend', icon: <Trash2 size={13} />, danger: true, onClick: () => onUnsend?.(msg.id) }] : []),
  ];

  return (
    <div {...longPress} className={`group flex items-end gap-1 px-3 ${isMe ? 'flex-row-reverse' : 'flex-row'} ${prevSame ? 'mt-px' : 'mt-1.5'}`}>
      {!isMe && (
        <div className={`shrink-0 mb-0.5 ${prevSame ? 'invisible' : ''}`}>
          <Avatar name={msgName} src={msg.sender.profile_picture ?? undefined} size="xs" />
        </div>
      )}

      <div className={`flex flex-col max-w-[65%] ${isMe ? 'items-end' : 'items-start'} relative`}>

        {/* Reply quote */}
        {msg.reply_to && (
          <div className={`flex items-center gap-1.5 px-2 py-1 mb-0.5 bg-gray-100 border-l-2 border-primary-400 rounded-lg max-w-full ${isMe ? 'self-end' : 'self-start'}`}>
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold text-primary-600 truncate">{msg.reply_to.sender_name}</p>
              <p className="text-[11px] text-gray-500 truncate max-w-[200px]">{msg.reply_to.body}</p>
            </div>
          </div>
        )}

        {msg.attachment && (
          <a href={msg.attachment} download target="_blank" rel="noreferrer"
            className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border transition-colors max-w-xs mb-0.5 ${
              isMe ? 'bg-[#d4f5d4] border-green-200 text-gray-800' : 'bg-gray-100 border-gray-200 hover:bg-gray-200 text-gray-700'
            }`}>
            <div className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${isMe ? 'bg-white/60' : 'bg-white'}`}>
              <FileText size={11} className="text-primary-600" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium truncate max-w-[160px] text-gray-700">{msg.attachment.split('/').pop()}</p>
              <p className="text-[10px] text-gray-400">File</p>
            </div>
            <Download size={11} className="ml-1.5 shrink-0 text-gray-400" />
          </a>
        )}

        {/* Main bubble */}
        {msg.is_deleted ? (
          <div className="px-3 py-1.5 rounded-2xl bg-gray-100 border border-dashed border-gray-300">
            <p className="text-[13px] text-gray-400 italic">Message unsent</p>
          </div>
        ) : editing ? (
          <div className="w-full">
            <textarea ref={editRef} value={editBody} onChange={e => setEditBody(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitEdit(); } if (e.key === 'Escape') setEditing(false); }}
              rows={2}
              className="w-full px-2.5 py-1.5 text-[13.5px] border border-primary-300 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-primary-300" />
            <div className="flex gap-2 mt-1">
              <button onClick={commitEdit} className="px-2.5 py-1 text-[11.5px] bg-primary-600 text-white rounded-md hover:bg-primary-700 font-medium">Save</button>
              <button onClick={() => setEditing(false)} className="px-2.5 py-1 text-[11.5px] text-gray-500 border border-gray-200 rounded-md hover:bg-gray-50">Cancel</button>
            </div>
          </div>
        ) : msg.body ? (
          <div className={`relative px-2.5 py-1 rounded-2xl ${isMe ? 'bg-[#d4f5d4] text-gray-800 rounded-br-sm' : 'bg-gray-100 text-gray-800 rounded-bl-sm'}`}>
            <p className="text-[14px] leading-snug whitespace-pre-wrap break-words pr-14">{msg.body}</p>
            <span className="absolute bottom-1 right-2 flex items-center gap-0.5">
              {msg.is_edited && <span className="text-[9px] text-gray-400 italic">edited</span>}
              <span className="text-[9.5px] text-gray-400">{formatTime(msg.timestamp)}</span>
              {isMe && <CheckCheck size={9} className={msg.is_read ? 'text-green-500' : 'text-gray-400'} />}
            </span>
          </div>
        ) : null}

        {/* Star indicator */}
        {msg.is_starred && !msg.is_deleted && (
          <div className={`mt-0.5 ${isMe ? 'self-end' : 'self-start'}`}>
            <Star size={10} className="text-yellow-400 fill-yellow-400" />
          </div>
        )}

        {/* Reactions */}
        {!msg.is_deleted && (msg.reactions?.length ?? 0) > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
            {(msg.reactions ?? []).map(r => (
              <button key={r.emoji} onClick={() => onReact?.(msg.id, r.emoji)}
                className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] border transition-colors ${
                  r.reacted ? 'bg-primary-50 border-primary-300 text-primary-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}>
                {r.emoji} <span className="text-[10px]">{r.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Hover toolbar — desktop only; mobile uses long-press → context menu */}
        {!msg.is_deleted && (
          <div className={`absolute ${isMe ? 'right-full mr-1' : 'left-full ml-1'} bottom-0 hidden md:group-hover:flex items-center gap-0.5 bg-white border border-gray-200 rounded-lg shadow-sm px-1 py-0.5`}>
            <div className="relative">
              <button onClick={() => setShowEmoji(v => !v)} title="React"
                className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500">
                <Smile size={13} />
              </button>
              {showEmoji && <EmojiPicker onPick={e => onReact?.(msg.id, e)} onClose={() => setShowEmoji(false)} />}
            </div>
            <button onClick={() => onReply?.(msg)} title="Reply"
              className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500">
              <Reply size={13} />
            </button>
            <button onClick={() => onStar?.(msg.id)} title={msg.is_starred ? 'Unstar' : 'Star'}
              className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500">
              <Star size={13} className={msg.is_starred ? 'text-yellow-400 fill-yellow-400' : ''} />
            </button>
            <button onClick={e => setCtxMenu({ x: e.clientX, y: e.clientY })} title="More"
              className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500">
              <MoreHorizontal size={13} />
            </button>
          </div>
        )}
      </div>

      {ctxMenu && <CtxMenu x={ctxMenu.x} y={ctxMenu.y} items={contextItems} onClose={() => setCtxMenu(null)} />}
    </div>
  );
}

export function MessageThread({ grouped, loading, currentUser, selectedName, scrollRef, onEdit, onUnsend, onReact, onStar, onReply, onForward }: MessageThreadProps) {
  const bgPattern = {
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60'%3E%3Cg fill='none' stroke='%23d1d5db' stroke-width='1.2' opacity='0.5' transform='rotate(45 30 30)'%3E%3Crect x='4' y='6' width='22' height='16' rx='5'/%3E%3Ccircle cx='11' cy='14' r='2'/%3E%3Ccircle cx='18' cy='14' r='2'/%3E%3Cpath d='M7 22 L4 27'/%3E%3C/g%3E%3C/svg%3E")`,
    backgroundRepeat: 'repeat' as const,
    backgroundSize: '60px 60px',
  };
  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto px-2 py-1" style={bgPattern}>
      {loading ? (
        <div className="flex items-center justify-center h-full">
          <p className="text-[13px] text-gray-400">Loading messages…</p>
        </div>
      ) : grouped.length === 0 ? (
        <div className="flex items-center justify-center h-full">
          <p className="text-[13px] text-gray-400">No messages yet. Start the conversation.</p>
        </div>
      ) : (
        <div>
          {grouped.map(([dateKey, msgs]) => (
            <div key={dateKey}>
              <div className="flex items-center gap-3 my-1.5">
                <div className="flex-1 border-t border-gray-100" />
                <span className="text-[11px] font-medium text-gray-400 bg-white px-2 shrink-0">{formatDateLabel(msgs[0].timestamp)}</span>
                <div className="flex-1 border-t border-gray-100" />
              </div>
              {msgs.map((msg, i) => {
                const isMe = msg.sender.id === currentUser?.id;
                const prevSame = i > 0 && msgs[i - 1].sender.id === msg.sender.id;
                const msgName = isMe
                  ? (`${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim() || currentUser?.username || 'You')
                  : selectedName;
                return (
                  <MessageBubble key={msg.id} msg={msg} isMe={isMe} msgName={msgName} prevSame={prevSame}
                    currentUser={currentUser} onEdit={onEdit} onUnsend={onUnsend} onReact={onReact}
                    onStar={onStar} onReply={onReply} onForward={onForward} />
                );
              })}
            </div>
          ))}
          <div className="h-px" />
        </div>
      )}
    </div>
  );
}
