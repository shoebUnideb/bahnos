import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Reply, Pin, MoreHorizontal, Star, Trash, Edit2, Forward, Copy, Check, X,
  CheckSquare, Flag, Calendar, FileText, FlaskConical, Package, ArrowUpRight,
  ClipboardList, FolderOpen, BookOpen, HelpCircle,
} from 'lucide-react';
import Avatar from '../../../components/ui/Avatar';
import { relativeTime } from '../../../utils/time';
import { sanitizeHtml } from '../../../utils/sanitize';
import type { WorkspaceChatMessage, WorkspaceDMMessage } from '../../../types';
import { FileAttachmentCard, ReactionRow, EmojiPickerPopup } from './ChatPrimitives';
import { MessageContextMenu, type ContextMenuAction } from './MessageContextMenu';
import { senderName } from './chatUtils';

function stripHtml(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent ?? div.innerText ?? html;
}

// ── Ticket share card ────────────────────────────────────────────────────────

interface NodeShareData {
  id: number; title: string; node_type: string; priority: string;
  status: string; due_date: string | null; canvas: number;
  slug: string; workspace_name: string; message?: string;
}

const NODE_TYPE_ICON: Record<string, React.ReactNode> = {
  task:        <CheckSquare size={14} className="text-gray-500" />,
  milestone:   <Flag        size={14} className="text-gray-500" />,
  meeting:     <Calendar    size={14} className="text-gray-500" />,
  note:        <FileText    size={14} className="text-gray-500" />,
  experiment:  <FlaskConical size={14} className="text-gray-500" />,
  deliverable: <Package     size={14} className="text-gray-500" />,
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function NodeShareCard({ data }: { data: NodeShareData }) {
  const navigate = useNavigate();
  const due = data.due_date
    ? new Date(data.due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : null;

  return (
    <div className="mt-1 max-w-[320px]">
      {data.message && (
        <p className="text-[13px] text-gray-700 mb-2">{data.message}</p>
      )}
      <div className="border border-gray-200 rounded-xl bg-white shadow-sm overflow-hidden">
        {/* Top accent bar */}
        <div className="h-0.5 bg-gray-200" />
        <div className="px-3.5 py-3">
          {/* URL link */}
          <a
            href={`/w/${data.slug}/canvas?canvas=${data.canvas}&node=${data.id}`}
            className="text-[11px] text-primary-500 hover:underline break-all block mb-2.5"
          >
            {window.location.origin}/w/{data.slug}/canvas?canvas={data.canvas}&node={data.id}
          </a>
          {/* Icon + title */}
          <div className="flex items-start gap-2 mb-2.5">
            <span className="mt-0.5 shrink-0 w-6 h-6 rounded-md bg-gray-100 flex items-center justify-center">
              {NODE_TYPE_ICON[data.node_type] ?? <CheckSquare size={14} className="text-gray-500" />}
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-gray-900 leading-snug">{data.title}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {cap(data.node_type)} #{data.id} · {data.workspace_name}
              </p>
            </div>
          </div>

          {/* Metadata grid */}
          <div className="grid grid-cols-3 gap-y-2 gap-x-3 text-[11px] mb-3">
            <div>
              <p className="text-gray-400 font-medium mb-0.5">Status</p>
              <span className="inline-block border border-gray-200 rounded px-1.5 py-0.5 text-gray-600 bg-gray-50">{data.status}</span>
            </div>
            <div>
              <p className="text-gray-400 font-medium mb-0.5">Priority</p>
              <span className="inline-block border border-gray-200 rounded px-1.5 py-0.5 text-gray-600 bg-gray-50">{cap(data.priority)}</span>
            </div>
            {due && (
              <div>
                <p className="text-gray-400 font-medium mb-0.5">Due</p>
                <span className="inline-block border border-gray-200 rounded px-1.5 py-0.5 text-gray-600 bg-gray-50">{due}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between pt-2.5 border-t border-gray-100">
            <span className="text-[10.5px] text-gray-400">{data.workspace_name} workspace</span>
            <button
              onClick={() => navigate(`/w/${data.slug}/canvas?canvas=${data.canvas}&node=${data.id}`)}
              className="flex items-center gap-1 px-2.5 py-1 bg-gray-800 hover:bg-gray-900 text-white text-[11px] font-semibold rounded-lg transition-colors"
            >
              Open ticket <ArrowUpRight size={11} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function parseNodeShare(body: string): NodeShareData | null {
  if (!body.startsWith('__node_share__:')) return null;
  try { return JSON.parse(body.slice('__node_share__:'.length)); } catch { return null; }
}

// ── Task share card ──────────────────────────────────────────────────────────

interface TaskShareData {
  id: number; title: string; task_type: string; status: string;
  due_date: string | null; submission_count: number; completed_count: number;
  slug: string; workspace_name: string; message?: string;
}

const TASK_TYPE_ICON: Record<string, React.ReactNode> = {
  assignment: <ClipboardList size={14} className="text-primary-500" />,
  project:    <FolderOpen    size={14} className="text-violet-500" />,
  resource:   <BookOpen      size={14} className="text-emerald-500" />,
  quiz:       <HelpCircle    size={14} className="text-amber-500" />,
};

const TASK_TYPE_BAR: Record<string, string> = {
  assignment: 'bg-primary-400',
  project:    'bg-violet-400',
  resource:   'bg-emerald-400',
  quiz:       'bg-amber-400',
};

const TASK_TYPE_LABEL: Record<string, string> = {
  assignment: 'Assignment',
  project:    'Project',
  resource:   'Resource',
  quiz:       'Quiz',
};

function TaskShareCard({ data }: { data: TaskShareData }) {
  const navigate = useNavigate();
  const total = data.submission_count;
  const done  = data.completed_count;
  const pct   = total > 0 ? Math.round((done / total) * 100) : null;
  const due = data.due_date
    ? new Date(data.due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : null;
  const barColor = TASK_TYPE_BAR[data.task_type] ?? 'bg-gray-300';
  const typeLabel = TASK_TYPE_LABEL[data.task_type] ?? cap(data.task_type);

  return (
    <div className="mt-1 max-w-[320px]">
      {data.message && (
        <p className="text-[13px] text-gray-700 mb-2">{data.message}</p>
      )}
      <div className="border border-gray-200 rounded-xl bg-white shadow-sm overflow-hidden">
        <div className={`h-1 ${barColor}`} />
        <div className="px-3.5 py-3">
          {/* URL */}
          <a
            href={`/w/${data.slug}/tasks/${data.id}`}
            className="text-[11px] text-primary-500 hover:underline break-all block mb-2.5"
          >
            {window.location.origin}/w/{data.slug}/tasks/{data.id}
          </a>

          {/* Icon + title */}
          <div className="flex items-start gap-2 mb-2.5">
            <span className="mt-0.5 shrink-0 w-6 h-6 rounded-md bg-gray-100 flex items-center justify-center">
              {TASK_TYPE_ICON[data.task_type] ?? <ClipboardList size={14} className="text-gray-500" />}
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-gray-900 leading-snug">{data.title}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {typeLabel} #{data.id} · {data.workspace_name}
              </p>
            </div>
          </div>

          {/* Metadata chips */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {[
              cap(data.status),
              typeLabel,
              ...(due ? [`Due ${due}`] : []),
              ...(pct !== null ? [`${done}/${total} · ${pct}%`] : []),
            ].map(t => (
              <span key={t} className="text-[10px] border border-gray-200 rounded px-1.5 py-0.5 text-gray-500 bg-gray-50">
                {t}
              </span>
            ))}
          </div>

          {/* Progress bar */}
          {total > 0 && (
            <div className="mb-3">
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor} transition-all`}
                  style={{ width: `${pct ?? 0}%` }}
                />
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between pt-2.5 border-t border-gray-100">
            <span className="text-[10.5px] text-gray-400">{data.workspace_name} workspace</span>
            <button
              onClick={() => navigate(`/w/${data.slug}/tasks/${data.id}`)}
              className="flex items-center gap-1 px-2.5 py-1 bg-gray-800 hover:bg-gray-900 text-white text-[11px] font-semibold rounded-lg transition-colors"
            >
              Open task <ArrowUpRight size={11} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function parseTaskShare(body: string): TaskShareData | null {
  if (!body.startsWith('__task_share__:')) return null;
  try { return JSON.parse(body.slice('__task_share__:'.length)); } catch { return null; }
}

// ── Message body renderer ────────────────────────────────────────────────────

function MessageBody({ body, className }: { body: string; className?: string }) {
  const nodeShare = parseNodeShare(body);
  if (nodeShare) return <NodeShareCard data={nodeShare} />;
  const taskShare = parseTaskShare(body);
  if (taskShare) return <TaskShareCard data={taskShare} />;
  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(body) }}
    />
  );
}

export function MessageBubble({
  msg, currentUserId, isOwner, isStarred, onReact, onPin, onDelete, onReply, onEdit, onForward, onStar,
}: {
  msg: WorkspaceChatMessage;
  currentUserId: number;
  isOwner: boolean;
  isStarred: boolean;
  onReact: (emoji: string) => void;
  onPin: () => void;
  onDelete: () => void;
  onReply: () => void;
  onEdit: (newBody: string) => void;
  onForward: () => void;
  onStar: () => void;
}) {
  const [emojiAnchor, setEmojiAnchor] = useState<HTMLButtonElement | null>(null);
  const emojiRef = useRef<HTMLButtonElement | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(() => stripHtml(msg.body));
  const editRef = useRef<HTMLTextAreaElement>(null);

  const isMe = msg.sender.id === currentUserId;
  const name = senderName(msg.sender);
  const isAnnouncement = msg.message_type === 'announcement';

  useEffect(() => {
    if (editing) {
      setEditBody(stripHtml(msg.body));
      setTimeout(() => editRef.current?.focus(), 0);
    }
  }, [editing, msg.body]);

  const commitEdit = () => {
    const trimmed = editBody.trim();
    if (trimmed && trimmed !== msg.body) onEdit(trimmed);
    setEditing(false);
  };

  const contextActions: ContextMenuAction[] = [
    { label: 'Copy text', icon: <Copy size={13} />, onClick: () => navigator.clipboard.writeText(msg.body) },
    { label: isStarred ? 'Unstar' : 'Star', icon: <Star size={13} className={isStarred ? 'text-yellow-500' : ''} />, onClick: onStar },
    { label: 'Forward', icon: <Forward size={13} />, onClick: onForward },
    ...(isMe ? [
      { label: 'Edit',   icon: <Edit2 size={13} />, onClick: () => setEditing(true) },
      { label: 'Unsend', icon: <Trash size={13} />, onClick: onDelete, danger: true },
    ] : []),
    ...(!isMe && isOwner ? [
      { label: 'Delete', icon: <Trash size={13} />, onClick: onDelete, danger: true },
    ] : []),
  ];

  const openCtx = (e: React.MouseEvent) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY });
  };

  return (
    <div
      onContextMenu={openCtx}
      className={`group flex items-start gap-1.5 px-1.5 py-0.5 rounded-xl hover:bg-gray-50/70 transition-colors relative ${
        isAnnouncement ? 'bg-amber-50/50 border border-amber-100 rounded-xl px-2 py-1' : ''
      } ${msg.is_pinned ? 'border-l-2 border-primary-400 pl-2' : ''} ${isStarred ? 'bg-yellow-50/40' : ''}`}
    >
      <Avatar src={msg.sender.profile_picture ?? undefined} name={name} size="xs" className="shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        {msg.reply_to && (
          <div className="flex items-center gap-1 mb-0.5 px-1.5 py-0.5 bg-gray-100 rounded-lg border-l-2 border-primary-400">
            <Reply size={11} className="text-gray-400 shrink-0" />
            <span className="text-[11px] text-gray-500 font-medium">{msg.reply_to.sender_name}:</span>
            <span className="text-[11px] text-gray-400 truncate">{msg.reply_to.body}</span>
          </div>
        )}
        <div className="flex items-baseline gap-2 mb-0.5">
          <span className="text-[13px] font-semibold text-gray-800">{name}</span>
          {isAnnouncement && (
            <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full uppercase tracking-wide">
              Announcement
            </span>
          )}
          {msg.is_pinned && (
            <span className="text-[10px] text-primary-500 flex items-center gap-0.5">
              <Pin size={9} /> Pinned
            </span>
          )}
          {isStarred && <Star size={10} className="text-yellow-400 fill-yellow-400" />}
          <span className="text-[11px] text-gray-400 ml-auto">{relativeTime(msg.created_at)}</span>
        </div>
        {msg.body && (
          <MessageBody
            body={msg.body}
            className="text-[13.5px] text-gray-700 leading-relaxed break-words rich-body"
          />
        )}
        {msg.attachment_url && (
          <FileAttachmentCard url={msg.attachment_url} name={msg.attachment_name} />
        )}
        <ReactionRow reactions={msg.reactions} currentUserId={currentUserId} onReact={onReact} />
      </div>

      <div className="absolute right-2 top-1 hidden group-hover:flex items-center gap-0.5 bg-white border border-gray-200 rounded-lg shadow-sm px-1 py-0.5">
        <button
          ref={emojiRef}
          onClick={() => setEmojiAnchor(emojiAnchor ? null : emojiRef.current)}
          className="w-6 h-6 flex items-center justify-center text-sm hover:bg-gray-100 rounded"
          title="React"
        >😊</button>
        <button onClick={onReply}
                className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500"
                title="Reply">
          <Reply size={12} />
        </button>
        {isOwner && (
          <button onClick={onPin}
                  className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500"
                  title={msg.is_pinned ? 'Unpin' : 'Pin'}>
            <Pin size={12} />
          </button>
        )}
        <button
          onClick={e => { e.stopPropagation(); setCtxMenu({ x: e.clientX, y: e.clientY }); }}
          className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500"
          title="More actions"
        >
          <MoreHorizontal size={12} />
        </button>
      </div>

      {emojiAnchor && (
        <EmojiPickerPopup anchorRef={emojiRef} onPick={onReact} onClose={() => setEmojiAnchor(null)} />
      )}
      {ctxMenu && (
        <MessageContextMenu x={ctxMenu.x} y={ctxMenu.y} actions={contextActions} onClose={() => setCtxMenu(null)} />
      )}

      {editing && (
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4" onMouseDown={() => setEditing(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onMouseDown={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <span className="text-[14px] font-semibold text-gray-800">Edit message</span>
              <button onClick={() => setEditing(false)} className="text-gray-400 hover:text-gray-600 transition-colors"><X size={18} /></button>
            </div>
            <div className="px-6 py-5 bg-gray-50/60">
              <div className="flex justify-start">
                <div className="max-w-[80%] px-3 py-2 rounded-2xl rounded-bl-sm bg-white border border-gray-200 shadow-sm text-gray-800">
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
    </div>
  );
}

export function DMMessageBubble({
  dm, currentUserId, isStarred, onEdit, onUnsend, onForward, onStar,
}: {
  dm: WorkspaceDMMessage;
  currentUserId: number;
  isStarred: boolean;
  onEdit: (newBody: string) => void;
  onUnsend: () => void;
  onForward: () => void;
  onStar: () => void;
}) {
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(() => stripHtml(dm.body));
  const editRef = useRef<HTMLTextAreaElement>(null);

  const isMe = dm.sender.id === currentUserId;
  const name = senderName(dm.sender);

  useEffect(() => {
    if (editing) {
      setEditBody(stripHtml(dm.body));
      setTimeout(() => editRef.current?.focus(), 0);
    }
  }, [editing, dm.body]);

  const commitEdit = () => {
    const trimmed = editBody.trim();
    if (trimmed && trimmed !== dm.body) onEdit(trimmed);
    setEditing(false);
  };

  const contextActions: ContextMenuAction[] = [
    { label: 'Copy text', icon: <Copy size={13} />, onClick: () => navigator.clipboard.writeText(dm.body) },
    { label: isStarred ? 'Unstar' : 'Star', icon: <Star size={13} className={isStarred ? 'text-yellow-500' : ''} />, onClick: onStar },
    { label: 'Forward', icon: <Forward size={13} />, onClick: onForward },
    ...(isMe ? [
      { label: 'Edit',   icon: <Edit2 size={13} />, onClick: () => setEditing(true) },
      { label: 'Unsend', icon: <Trash size={13} />, onClick: onUnsend, danger: true },
    ] : []),
  ];

  const openCtx = (e: React.MouseEvent) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY });
  };

  return (
    <div
      onContextMenu={openCtx}
      className={`group flex items-end gap-1.5 px-2 py-px ${isMe ? 'justify-end' : 'justify-start'} ${isStarred ? 'bg-yellow-50/30' : ''}`}
    >
      {!isMe && (
        <Avatar src={dm.sender.profile_picture ?? undefined} name={name} size="xs" className="shrink-0 mb-0.5" />
      )}

      <div className={`flex flex-col max-w-[42%] ${isMe ? 'items-end' : 'items-start'}`}>
          <div className={`px-2 py-1 rounded-xl ${isMe ? 'bg-[#d4f5d4] text-gray-800 rounded-br-sm' : 'bg-white text-gray-800 rounded-bl-sm shadow-sm border border-gray-100'}`}>
            {dm.body && (
              <MessageBody
                body={dm.body}
                className="text-[13px] leading-snug break-words rich-body"
              />
            )}
            {dm.attachment_url && <FileAttachmentCard url={dm.attachment_url} />}
            <div className={`flex items-center gap-1 mt-0.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
              <span className="text-[9.5px] leading-none text-gray-400">
                {relativeTime(dm.created_at)}
              </span>
              {isStarred && <Star size={9} className="text-yellow-400 fill-yellow-400 ml-0.5" />}
            </div>
          </div>
      </div>

      <div className={`hidden group-hover:flex items-center gap-0.5 bg-white border border-gray-200 rounded-lg shadow-sm px-1 py-0.5 shrink-0 mb-1 ${isMe ? 'order-first' : 'order-last'}`}>
        <button onClick={onStar}
                className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded"
                title={isStarred ? 'Unstar' : 'Star'}>
          <Star size={12} className={isStarred ? 'text-yellow-400 fill-yellow-400' : 'text-gray-400'} />
        </button>
        <button
          onClick={e => { e.stopPropagation(); setCtxMenu({ x: e.clientX, y: e.clientY }); }}
          className="w-6 h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-500"
          title="More actions"
        >
          <MoreHorizontal size={12} />
        </button>
      </div>

      {ctxMenu && (
        <MessageContextMenu x={ctxMenu.x} y={ctxMenu.y} actions={contextActions} onClose={() => setCtxMenu(null)} />
      )}

      {editing && (
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4" onMouseDown={() => setEditing(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onMouseDown={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <span className="text-[14px] font-semibold text-gray-800">Edit message</span>
              <button onClick={() => setEditing(false)} className="text-gray-400 hover:text-gray-600 transition-colors"><X size={18} /></button>
            </div>
            <div className="px-6 py-5 bg-gray-50/60">
              <div className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-gray-800 ${isMe ? 'bg-[#d4f5d4] rounded-br-sm' : 'bg-white border border-gray-200 shadow-sm rounded-bl-sm'}`}>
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
    </div>
  );
}
