import { useState } from 'react';
import {
  X, Search, Send, Hash, MessageSquare,
  ClipboardList, FolderOpen, BookOpen, HelpCircle,
  ArrowUpRight,
} from 'lucide-react';
import { useApiList } from '../../../hooks/useApi';
import { workspacesApi } from '../../../api/workspaces';
import apiClient from '../../../api/apiClient';
import type { WorkspaceTask } from '../../../types';
import type { WorkspaceChatChannel, WorkspaceDMConversation } from '../../../types';

interface Props {
  task: WorkspaceTask;
  workspaceId: number;
  workspaceSlug: string;
  workspaceName: string;
  onClose: () => void;
}

type Recipient =
  | { kind: 'dm';      userId: number;    name: string; avatar?: string | null }
  | { kind: 'channel'; channelId: number; name: string };

const TYPE_ICON: Record<string, React.ReactNode> = {
  assignment: <ClipboardList size={14} className="text-primary-500" />,
  project:    <FolderOpen    size={14} className="text-violet-500" />,
  resource:   <BookOpen      size={14} className="text-emerald-500" />,
  quiz:       <HelpCircle    size={14} className="text-amber-500" />,
};

const TYPE_BAR: Record<string, string> = {
  assignment: 'bg-primary-400',
  project:    'bg-violet-400',
  resource:   'bg-emerald-400',
  quiz:       'bg-amber-400',
};

const TYPE_LABEL: Record<string, string> = {
  assignment: 'Assignment',
  project:    'Project',
  resource:   'Resource',
  quiz:       'Quiz',
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function ShareTaskModal({ task, workspaceId, workspaceSlug, workspaceName, onClose }: Props) {
  const [search, setSearch]     = useState('');
  const [selected, setSelected] = useState<Recipient | null>(null);
  const [message, setMessage]   = useState('');
  const [sending, setSending]   = useState(false);
  const [sent, setSent]         = useState(false);

  const { data: channels } = useApiList<WorkspaceChatChannel>(
    () => workspacesApi.getChannels(workspaceId), [workspaceId],
  );
  const { data: dms } = useApiList<WorkspaceDMConversation>(
    () => workspacesApi.getDMConversations(workspaceId), [workspaceId],
  );

  const recipients: Recipient[] = [
    ...channels
      .filter(c => !c.is_archived)
      .map(c => ({ kind: 'channel' as const, channelId: c.id, name: c.name })),
    ...dms.map(d => {
      const name = [d.user.first_name, d.user.last_name].filter(Boolean).join(' ') || d.user.username;
      return { kind: 'dm' as const, userId: d.user.id, name, avatar: d.user.profile_picture };
    }),
  ].filter(r => r.name.toLowerCase().includes(search.toLowerCase()));

  const total = task.submission_count;
  const done  = task.completed_count;
  const pct   = total > 0 ? Math.round((done / total) * 100) : null;

  const due = task.due_date
    ? new Date(task.due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : null;

  const handleSend = async () => {
    if (!selected) return;
    setSending(true);
    try {
      await apiClient.initCsrf();
      const payload = JSON.stringify({
        id: task.id,
        title: task.title,
        task_type: task.task_type,
        status: task.status,
        due_date: task.due_date,
        submission_count: task.submission_count,
        completed_count: task.completed_count,
        slug: workspaceSlug,
        workspace_name: workspaceName,
        message: message.trim(),
      });
      const fd = new FormData();
      fd.append('body', `__task_share__:${payload}`);
      fd.append('message_type', 'text');
      if (selected.kind === 'dm') {
        await workspacesApi.sendDMMessage(workspaceId, selected.userId, fd);
      } else {
        await workspacesApi.sendChannelMessage(workspaceId, selected.channelId, fd);
      }
      setSent(true);
      setTimeout(onClose, 900);
    } finally { setSending(false); }
  };

  const barColor = TYPE_BAR[task.task_type] ?? 'bg-gray-300';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/30" />
      <div
        className="relative bg-white rounded-xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <p className="text-[13px] font-semibold text-gray-800">Share task</p>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 rounded transition-colors">
            <X size={14} />
          </button>
        </div>

        <div className="px-4 py-3 space-y-3">
          {/* Preview card (what the recipient sees in chat) */}
          <div className="border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <div className={`h-1 ${barColor}`} />
            <div className="px-3.5 py-3 bg-white">
              {/* URL */}
              <p className="text-[10.5px] text-primary-500 mb-2.5 break-all">
                {window.location.origin}/w/{workspaceSlug}/tasks/{task.id}
              </p>
              {/* Icon + title */}
              <div className="flex items-start gap-2 mb-2.5">
                <span className="mt-0.5 shrink-0 w-6 h-6 rounded-md bg-gray-100 flex items-center justify-center">
                  {TYPE_ICON[task.task_type] ?? <ClipboardList size={14} className="text-gray-500" />}
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-gray-900 leading-snug">{task.title}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {TYPE_LABEL[task.task_type] ?? cap(task.task_type)} #{task.id} · {workspaceName}
                  </p>
                </div>
              </div>

              {/* Metadata chips */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {[
                  cap(task.status),
                  TYPE_LABEL[task.task_type] ?? cap(task.task_type),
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
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Footer */}
              <div className="flex items-center justify-between pt-2.5 border-t border-gray-100">
                <span className="text-[10.5px] text-gray-400">{workspaceName} workspace</span>
                <span className="flex items-center gap-1 px-2.5 py-1 bg-gray-800 text-white text-[11px] font-semibold rounded-lg">
                  Open task <ArrowUpRight size={11} />
                </span>
              </div>
            </div>
          </div>

          {/* Optional message */}
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Add a message… (optional)"
            rows={2}
            className="w-full text-[12.5px] border border-gray-200 rounded-lg px-3 py-2 resize-none outline-none focus:ring-2 focus:ring-primary-300 text-gray-700 placeholder-gray-400"
          />

          {/* Recipient search */}
          <div className="relative">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search channels or people…"
              className="w-full pl-7 pr-3 py-1.5 text-[12px] border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary-300"
            />
          </div>

          {/* Recipient list */}
          <div className="max-h-40 overflow-y-auto scrollbar-none space-y-0.5 -mx-1">
            {recipients.map(r => {
              const key = r.kind === 'dm' ? `dm-${r.userId}` : `ch-${r.channelId}`;
              const isSelected = selected && (
                (r.kind === 'dm' && selected.kind === 'dm' && r.userId === selected.userId) ||
                (r.kind === 'channel' && selected.kind === 'channel' && r.channelId === selected.channelId)
              );
              return (
                <button key={key} onClick={() => setSelected(r)}
                  className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left transition-colors ${
                    isSelected ? 'bg-primary-50 text-primary-700' : 'hover:bg-gray-50 text-gray-700'
                  }`}
                >
                  {r.kind === 'channel' ? (
                    <span className="w-6 h-6 rounded bg-gray-100 flex items-center justify-center shrink-0">
                      <Hash size={11} className="text-gray-500" />
                    </span>
                  ) : r.avatar ? (
                    <img src={r.avatar} alt={r.name} className="w-6 h-6 rounded object-cover shrink-0" />
                  ) : (
                    <span className="w-6 h-6 rounded bg-gray-200 flex items-center justify-center shrink-0">
                      <MessageSquare size={11} className="text-gray-500" />
                    </span>
                  )}
                  <span className="text-[12.5px] truncate">{r.kind === 'channel' ? `#${r.name}` : r.name}</span>
                </button>
              );
            })}
            {recipients.length === 0 && (
              <p className="text-[12px] text-gray-400 text-center py-3">No results</p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-end gap-2">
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
