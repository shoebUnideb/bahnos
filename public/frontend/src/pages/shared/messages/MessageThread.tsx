import { useState, useEffect, useRef } from 'react';
import {
  FileText, CheckCheck, Download, Star, MoreHorizontal,
  Copy, Forward, Edit2, Trash, Check, Reply, X,
} from 'lucide-react';
import Avatar from '../../../components/ui/Avatar';
import type { Message } from '../../../types';
import { formatTime, formatDateLabel, stripHtml } from './messagesUtils';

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
  starredIds: Set<number>;
  firstUnreadId?: number | null;
  onEdit: (msgId: number, newBody: string) => void;
  onUnsend: (msgId: number) => void;
  onForward: (msg: Message) => void;
  onStar: (msgId: number) => void;
  onReply: (msg: Message) => void;
  onReact: (msgId: number, emoji: string) => void;
}

const BG_PATTERN = {
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60'%3E%3Cg fill='none' stroke='%23d1d5db' stroke-width='1.2' opacity='0.5' transform='rotate(45 30 30)'%3E%3Crect x='4' y='6' width='22' height='16' rx='5'/%3E%3Ccircle cx='11' cy='14' r='2'/%3E%3Ccircle cx='18' cy='14' r='2'/%3E%3Cpath d='M7 22 L4 27'/%3E%3C/g%3E%3C/svg%3E")`,
  backgroundRepeat: 'repeat' as const,
  backgroundSize: '60px 60px',
};

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '👏', '🔥'];

const isImageUrl = (url: string) => /\.(jpe?g|png|gif|webp|svg)(\?|$)/i.test(url);

/* ── Context menu ─────────────────────────────────────────────────── */
interface CtxAction { label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean; }

function MsgContextMenu({ x, y, actions, onClose }: { x: number; y: number; actions: CtxAction[]; onClose: () => void }) {
  const top  = Math.min(y, window.innerHeight - actions.length * 40 - 16);
  const left = Math.min(x, window.innerWidth - 180);
  useEffect(() => {
    window.addEventListener('scroll', onClose, true);
    return () => window.removeEventListener('scroll', onClose, true);
  }, [onClose]);
  return (
    <>
      <div className="fixed inset-0" style={{ zIndex: 9998 }} onMouseDown={onClose} onContextMenu={e => { e.preventDefault(); onClose(); }} />
      <div style={{ position: 'fixed', top, left, zIndex: 9999 }} className="bg-white rounded-xl shadow-2xl border border-gray-200 py-1 min-w-[164px] overflow-hidden">
        {actions.map((a, i) => (
          <button key={i} onMouseDown={e => e.stopPropagation()} onClick={() => { a.onClick(); onClose(); }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-[12.5px] font-medium transition-colors text-left ${a.danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-700 hover:bg-gray-50'}`}>
            <span className="shrink-0 opacity-70">{a.icon}</span>{a.label}
          </button>
        ))}
      </div>
    </>
  );
}

/* ── Single message bubble ────────────────────────────────────────── */
function MsgBubble({ msg, isMe, prevSame, msgName, isStarred, onEdit, onUnsend, onForward, onStar, onReply, onReact, onOpenLightbox }: {
  msg: Message; isMe: boolean; prevSame: boolean; msgName: string; isStarred: boolean;
  onEdit: (newBody: string) => void; onUnsend: () => void; onForward: () => void;
  onStar: () => void; onReply: () => void; onReact: (emoji: string) => void;
  onOpenLightbox: (url: string) => void;
}) {
  const [ctxMenu,      setCtxMenu]      = useState<{ x: number; y: number } | null>(null);
  const [editing,      setEditing]      = useState(false);
  const [editBody,     setEditBody]     = useState(() => stripHtml(msg.body));
  const [emojiOpen,    setEmojiOpen]    = useState(false);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const emojiRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (editing) { setEditBody(stripHtml(msg.body)); setTimeout(() => editRef.current?.focus(), 0); }
  }, [editing, msg.body]);

  const commitEdit = () => {
    const trimmed = editBody.trim();
    if (trimmed && trimmed !== msg.body) onEdit(trimmed);
    setEditing(false);
  };

  const contextActions: CtxAction[] = [
    { label: 'Copy text',              icon: <Copy size={13} />,    onClick: () => navigator.clipboard.writeText(stripHtml(msg.body)) },
    { label: isStarred ? 'Unstar' : 'Star', icon: <Star size={13} className={isStarred ? 'text-yellow-500' : ''} />, onClick: onStar },
    { label: 'Reply',                  icon: <Reply size={13} />,   onClick: onReply },
    { label: 'Forward',                icon: <Forward size={13} />, onClick: onForward },
    ...(isMe ? [
      { label: 'Edit',   icon: <Edit2 size={13} />, onClick: () => setEditing(true) },
      { label: 'Unsend', icon: <Trash size={13} />, onClick: onUnsend, danger: true },
    ] : []),
  ];

  const openCtx = (e: React.MouseEvent) => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY }); };

  return (
    <div
      onContextMenu={openCtx}
      data-msg-id={msg.id}
      className={`group flex items-end gap-1 px-3 ${isMe ? 'flex-row-reverse' : 'flex-row'} ${prevSame ? 'mt-px' : 'mt-1.5'} ${isStarred ? 'bg-yellow-50/30' : ''}`}
    >
      {!isMe && (
        <div className={`shrink-0 mb-0.5 ${prevSame ? 'invisible' : ''}`}>
          <Avatar name={msgName} src={msg.sender.profile_picture ?? undefined} size="xs" />
        </div>
      )}

      <div className={`relative flex flex-col max-w-[65%] ${isMe ? 'items-end' : 'items-start'}`}>
        {/* Forwarded label */}
        {msg.is_forwarded && (
          <div className={`flex items-center gap-1 mb-0.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
            <Forward size={10} className="text-gray-400" />
            <span className="text-[10.5px] text-gray-400 italic">Forwarded</span>
          </div>
        )}

        {/* Quoted reply */}
        {msg.reply_to && (
          <div className={`flex items-center gap-1 mb-0.5 px-1.5 py-0.5 bg-gray-100 rounded-lg border-l-2 border-primary-400 max-w-full`}>
            <Reply size={11} className="text-gray-400 shrink-0" />
            <span className="text-[11px] text-gray-500 font-medium shrink-0">{msg.reply_to.sender_name}:</span>
            <span className="text-[11px] text-gray-400 truncate">{stripHtml(msg.reply_to.body)}</span>
          </div>
        )}

        {/* Attachment */}
        {msg.attachment && (
          isImageUrl(msg.attachment) ? (
            <button onClick={() => onOpenLightbox(msg.attachment!)} className="mb-0.5 rounded-xl overflow-hidden">
              <img src={msg.attachment} alt="Image" className="max-w-[220px] max-h-[220px] object-cover cursor-zoom-in rounded-xl" />
            </button>
          ) : (
            <a href={msg.attachment} download target="_blank" rel="noreferrer"
              className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border transition-colors max-w-xs mb-0.5 ${
                isMe ? 'bg-[#d4f5d4] border-green-300 hover:bg-[#c2efc2] text-gray-800'
                     : 'bg-white border-gray-200 hover:bg-gray-100 text-gray-700'
              }`}>
              <div className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${isMe ? 'bg-green-200' : 'bg-gray-100'}`}>
                <FileText size={11} className={isMe ? 'text-green-700' : 'text-primary-600'} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium truncate max-w-[160px] text-gray-800">{msg.attachment.split('/').pop()}</p>
                <p className="text-[10px] text-gray-500">File</p>
              </div>
              <Download size={11} className="ml-1.5 shrink-0 text-gray-500" />
            </a>
          )
        )}

        {/* Bubble body */}
        {msg.body ? (
          <div className={`relative px-2.5 py-1 rounded-2xl ${isMe ? 'bg-[#d4f5d4] text-gray-800 rounded-br-sm' : 'bg-white text-gray-800 rounded-bl-sm shadow-sm border border-gray-100'}`}>
            <div
              className="text-[14px] leading-snug break-words pr-14 rich-body"
              dangerouslySetInnerHTML={{ __html: msg.body }}
            />
            <span className={`absolute bottom-1 right-2 flex items-center gap-0.5 ${isMe ? 'flex-row-reverse' : ''}`}>
              <span className="text-[9.5px] text-gray-400">{formatTime(msg.timestamp)}</span>
              {isMe && <CheckCheck size={9} className={msg.is_read ? 'text-green-600' : 'text-gray-400'} />}
              {isStarred && <Star size={8} className="text-yellow-400 fill-yellow-400 ml-0.5" />}
            </span>
          </div>
        ) : (
          !msg.attachment && (
            <div className={`flex items-center gap-0.5 ${isMe ? 'flex-row-reverse' : ''}`}>
              <span className="text-[9.5px] text-gray-400">{formatTime(msg.timestamp)}</span>
              {isMe && <CheckCheck size={9} className={msg.is_read ? 'text-green-600' : 'text-gray-400'} />}
            </div>
          )
        )}

        {/* Edit modal */}
        {editing && (
          <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4" onMouseDown={() => setEditing(false)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onMouseDown={e => e.stopPropagation()}>
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                <span className="text-[14px] font-semibold text-gray-800">Edit message</span>
                <button onClick={() => setEditing(false)} className="text-gray-400 hover:text-gray-600 transition-colors"><X size={18} /></button>
              </div>
              <div className="px-6 py-5 bg-gray-50/60">
                <div className="flex justify-end">
                  <div className="max-w-[80%] px-3 py-2 rounded-2xl rounded-br-sm bg-[#d4f5d4] text-gray-800">
                    <p className="text-[14px] leading-snug whitespace-pre-wrap break-words">{editBody}</p>
                  </div>
                </div>
              </div>
              <div className="px-4 py-3 flex items-center gap-3 border-t border-gray-100">
                <textarea
                  ref={editRef}
                  value={editBody}
                  onChange={e => setEditBody(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitEdit(); } if (e.key === 'Escape') setEditing(false); }}
                  rows={1}
                  className="flex-1 px-0 py-1 text-[14px] text-gray-800 border-0 border-b-2 border-green-500 focus:outline-none resize-none bg-transparent"
                />
                <button onClick={commitEdit}
                  className="w-9 h-9 bg-green-500 hover:bg-green-600 text-white rounded-full flex items-center justify-center shrink-0 transition-colors shadow-sm">
                  <Check size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Reactions */}
        {(msg.reactions?.length ?? 0) > 0 && (
          <div className="flex flex-wrap gap-1 mt-0.5">
            {msg.reactions!.map(r => (
              <button key={r.emoji} onClick={() => onReact(r.emoji)}
                className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] border transition-colors ${
                  r.by_me ? 'bg-primary-50 border-primary-200 text-primary-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}>
                {r.emoji}<span className="ml-0.5">{r.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Hover toolbar — absolutely positioned so it never shifts the bubble */}
        <div className={`absolute top-0 flex items-center gap-0.5 bg-white border border-gray-200 rounded-lg shadow-sm px-1 py-0.5 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-opacity ${isMe ? 'right-full mr-1' : 'left-full ml-1'}`}>
        {/* Emoji reaction picker */}
        <div className="relative">
          <button ref={emojiRef} onClick={() => setEmojiOpen(v => !v)}
            className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-[13px]" title="React">😊</button>
          {emojiOpen && (
            <>
              <div className="fixed inset-0" style={{ zIndex: 9997 }} onMouseDown={() => setEmojiOpen(false)} />
              <div style={{ zIndex: 9998 }}
                className={`absolute bottom-full mb-1 ${isMe ? 'right-0' : 'left-0'} bg-white border border-gray-200 rounded-xl shadow-xl p-1.5 flex gap-1`}>
                {REACTION_EMOJIS.map(e => (
                  <button key={e} onClick={() => { onReact(e); setEmojiOpen(false); }}
                    className="w-7 h-7 flex items-center justify-center hover:bg-gray-100 rounded-lg text-[16px] transition-colors">{e}</button>
                ))}
              </div>
            </>
          )}
        </div>
        <button onClick={onReply} className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500" title="Reply">
          <Reply size={12} />
        </button>
        <button onClick={onStar} className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded" title={isStarred ? 'Unstar' : 'Star'}>
          <Star size={12} className={isStarred ? 'text-yellow-400 fill-yellow-400' : 'text-gray-400'} />
        </button>
        <button onClick={e => { e.stopPropagation(); setCtxMenu({ x: e.clientX, y: e.clientY }); }}
          className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500" title="More">
          <MoreHorizontal size={12} />
        </button>
      </div>
      </div>

      {ctxMenu && <MsgContextMenu x={ctxMenu.x} y={ctxMenu.y} actions={contextActions} onClose={() => setCtxMenu(null)} />}
    </div>
  );
}

/* ── Thread ───────────────────────────────────────────────────────── */
export function MessageThread({
  grouped, loading, currentUser, selectedName, scrollRef,
  starredIds, firstUnreadId,
  onEdit, onUnsend, onForward, onStar, onReply, onReact,
}: MessageThreadProps) {
  const [lightbox, setLightbox] = useState<string | null>(null);

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto px-2 py-1" style={BG_PATTERN}>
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
                <div className="flex-1 border-t border-gray-200" />
                <span className="text-[11px] font-medium text-gray-400 bg-white/90 px-2 shrink-0 rounded-full">{formatDateLabel(msgs[0].timestamp)}</span>
                <div className="flex-1 border-t border-gray-200" />
              </div>
              {msgs.map((msg, i) => {
                const isMe = msg.sender.id === currentUser?.id;
                const prevSame = i > 0 && msgs[i - 1].sender.id === msg.sender.id;
                const msgName = isMe
                  ? (`${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim() || currentUser?.username || 'You')
                  : selectedName;
                return (
                  <div key={msg.id}>
                    {msg.id === firstUnreadId && (
                      <div className="flex items-center gap-3 my-1.5">
                        <div className="flex-1 border-t border-primary-300" />
                        <span className="text-[11px] font-semibold text-primary-500 bg-white/90 px-2 shrink-0 rounded-full">New messages</span>
                        <div className="flex-1 border-t border-primary-300" />
                      </div>
                    )}
                    <MsgBubble
                      msg={msg}
                      isMe={isMe}
                      prevSame={prevSame}
                      msgName={msgName}
                      isStarred={starredIds.has(msg.id)}
                      onEdit={newBody => onEdit(msg.id, newBody)}
                      onUnsend={() => onUnsend(msg.id)}
                      onForward={() => onForward(msg)}
                      onStar={() => onStar(msg.id)}
                      onReply={() => onReply(msg)}
                      onReact={emoji => onReact(msg.id, emoji)}
                      onOpenLightbox={setLightbox}
                    />
                  </div>
                );
              })}
            </div>
          ))}
          <div className="h-px" />
        </div>
      )}

      {/* Image lightbox */}
      {lightbox && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="Full size" className="max-w-[90vw] max-h-[90vh] rounded-xl shadow-2xl object-contain" />
        </div>
      )}
    </div>
  );
}
