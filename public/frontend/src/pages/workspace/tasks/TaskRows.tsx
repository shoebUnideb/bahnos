import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ChevronRight, ChevronDown, ChevronUp, Layers, MoreHorizontal, Pencil, Archive, Trash2, SendHorizontal, Share2 } from 'lucide-react';
import { SECTION_COLORS, TYPE_META, STATUS_META } from './taskConstants';
import { dueDateInfo } from './taskUtils';
import type { WorkspaceTask, WorkspaceTaskSection } from '../../../types';

const MENTOR_COLS  = 'grid-cols-[36px_1fr_110px_130px_90px_100px_44px]';
const STUDENT_COLS = 'grid-cols-[36px_1fr_110px_130px_130px_36px]';

const HDR = 'px-5 py-2.5 text-[10.5px] font-semibold text-gray-400 uppercase tracking-widest border-b border-gray-100 bg-white';

export function TableHeader({ isOwner }: { isOwner: boolean }) {
  if (isOwner) {
    return (
      <div className={`grid ${MENTOR_COLS} items-center ${HDR}`}>
        <span className="text-center">#</span>
        <span>Task</span>
        <span>Type</span>
        <span>Due Date</span>
        <span>Progress</span>
        <span>Status</span>
        <span />
      </div>
    );
  }
  return (
    <div className={`grid ${STUDENT_COLS} items-center ${HDR}`}>
      <span className="text-center">#</span>
      <span>Task</span>
      <span>Type</span>
      <span>Due Date</span>
      <span>My Status</span>
      <span />
    </div>
  );
}

export function TaskActionMenu({
  task, onEdit, onPublish, onArchive, onDelete, onShare, canEdit = true,
}: {
  task: WorkspaceTask;
  onEdit: () => void;
  onPublish: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onShare?: () => void;
  canEdit?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        btnRef.current && !btnRef.current.contains(e.target as Node)
      ) setOpen(false);
    };
    const closeOnScroll = () => setOpen(false);
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', closeOnScroll, true);
    return () => {
      document.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', closeOnScroll, true);
    };
  }, [open]);

  const handleOpen = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + 4, right: window.innerWidth - r.right });
    setOpen(v => !v);
  };

  const item = (label: string, icon: React.ReactNode, action: () => void, cls = '') => (
    <button
      onMouseDown={e => { e.preventDefault(); e.stopPropagation(); action(); setOpen(false); }}
      className={`w-full flex items-center gap-2.5 px-3 py-2 text-[12.5px] font-medium text-left hover:bg-gray-50 transition-colors rounded-lg ${cls}`}
    >
      {icon}{label}
    </button>
  );

  return (
    <div className="shrink-0 flex justify-center" onClick={e => e.preventDefault()}>
      <button
        ref={btnRef}
        onMouseDown={handleOpen}
        className={`p-1.5 rounded-lg transition-colors ${open ? 'bg-gray-100 text-gray-700' : 'text-gray-300 hover:text-gray-600 hover:bg-gray-100'}`}
      >
        <MoreHorizontal size={15} />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          style={{ position: 'fixed', top: pos.top, right: pos.right, zIndex: 9999 }}
          className="bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 px-1.5 w-44 space-y-0.5"
        >
          {canEdit && item('Edit', <Pencil size={13} className="text-gray-400" />, onEdit)}
          {task.status === 'draft' && item('Publish', <SendHorizontal size={13} className="text-emerald-500" />, onPublish, 'text-emerald-700')}
          {task.status === 'archived'
            ? item('Unarchive', <Archive size={13} className="text-amber-500" />, onArchive, 'text-amber-700')
            : item('Archive',   <Archive size={13} className="text-amber-400" />, onArchive, 'text-amber-600')}
          {onShare && item('Share to chat', <Share2 size={13} className="text-primary-500" />, onShare, 'text-primary-700')}
          {canEdit && <div className="border-t border-gray-100 my-1" />}
          {canEdit && item('Delete', <Trash2 size={13} className="text-red-400" />, onDelete, 'text-red-600')}
        </div>,
        document.body,
      )}
    </div>
  );
}

export function MentorTableRow({ task, slug, index, onEdit, onPublish, onArchive, onDelete, onShare, canEdit = true }: {
  task: WorkspaceTask; slug: string; index: number;
  onEdit: () => void; onPublish: () => void; onArchive: () => void; onDelete: () => void;
  onShare?: () => void;
  canEdit?: boolean;
}) {
  const total = task.submission_count;
  const done  = task.completed_count;
  const pct   = total ? Math.round((done / total) * 100) : null;
  const due   = dueDateInfo(task.due_date);

  const typeLabel   = TYPE_META[task.task_type]?.label ?? task.task_type;
  const statusLabel =
    task.status === 'draft'    ? 'Draft' :
    task.status === 'archived' ? 'Archived' : 'Published';

  const statusCls =
    task.status === 'published' ? 'text-gray-800' :
    task.status === 'archived'  ? 'text-gray-400'  : 'text-gray-500';

  const dueCls =
    !due                     ? 'text-gray-300' :
    due.urgency === 'overdue' ? 'text-red-500'  :
    due.urgency === 'today'   ? 'text-orange-500' :
    due.urgency === 'soon'    ? 'text-yellow-600' : 'text-gray-700';

  return (
    <Link to={`/w/${slug}/tasks/${task.id}`}>
      <div className={`grid ${MENTOR_COLS} items-center px-5 py-3 border-b border-gray-100 hover:bg-gray-50/60 transition-colors group bg-white`}>
        <span className="text-[11.5px] text-gray-300 text-center tabular-nums">{index}</span>

        <div className="min-w-0 pr-4">
          <p className="text-[13.5px] font-medium text-gray-900 truncate group-hover:text-primary-700 leading-snug">
            {task.title}
          </p>
          <p className="text-[11.5px] text-gray-400 mt-0.5">
            {total} {total === 1 ? 'student' : 'students'}
            {task.submitted_count > 0 && ` · ${task.submitted_count} to review`}
          </p>
        </div>

        <span className="text-[12.5px] text-gray-600">{typeLabel}</span>

        <span className={`text-[12.5px] ${dueCls}`}>
          {due ? due.text : '—'}
        </span>

        <span className="text-[12.5px] text-gray-600 tabular-nums">
          {total > 0 ? `${done}/${total}${pct !== null ? ` · ${pct}%` : ''}` : '—'}
        </span>

        <span className={`text-[12.5px] font-medium ${statusCls}`}>{statusLabel}</span>

        <TaskActionMenu task={task} onEdit={onEdit} onPublish={onPublish} onArchive={onArchive} onDelete={onDelete} onShare={onShare} canEdit={canEdit} />
      </div>
    </Link>
  );
}

export function StudentTableRow({ task, slug, index }: { task: WorkspaceTask; slug: string; index: number }) {
  const due    = dueDateInfo(task.due_date);
  const status = task.my_submission_status;

  const typeLabel = TYPE_META[task.task_type]?.label ?? task.task_type;

  const statusLabel = status ? STATUS_META[status]?.label ?? status : '—';
  const statusCls   =
    !status                        ? 'text-gray-300' :
    status === 'completed'         ? 'text-green-600' :
    status === 'needs_revision'    ? 'text-orange-500' :
    status === 'submitted' || status === 'resubmitted' ? 'text-indigo-600' :
    status === 'in_progress'       ? 'text-primary-600' : 'text-gray-400';

  const dueCls =
    !due                     ? 'text-gray-300' :
    due.urgency === 'overdue' ? 'text-red-500'  :
    due.urgency === 'today'   ? 'text-orange-500' :
    due.urgency === 'soon'    ? 'text-yellow-600' : 'text-gray-700';

  if (task.is_locked) {
    return (
      <div className={`grid ${STUDENT_COLS} items-center px-5 py-3 border-b border-gray-100 bg-gray-50/40`}>
        <span className="text-[11.5px] text-gray-300 text-center tabular-nums">{index}</span>
        <div className="min-w-0 pr-4">
          <p className="text-[13.5px] font-medium text-gray-400 truncate leading-snug">{task.title}</p>
          <p className="text-[11.5px] text-gray-400 mt-0.5">Locked · complete prerequisites to unlock</p>
        </div>
        <span className="text-[12.5px] text-gray-400">{typeLabel}</span>
        <span className="text-[12.5px] text-gray-300">—</span>
        <span className="text-[12.5px] text-gray-400">Locked</span>
        <span />
      </div>
    );
  }

  return (
    <Link to={`/w/${slug}/tasks/${task.id}`}>
      <div className={`grid ${STUDENT_COLS} items-center px-5 py-3 border-b border-gray-100 hover:bg-gray-50/60 transition-colors group bg-white`}>
        <span className="text-[11.5px] text-gray-300 text-center tabular-nums">{index}</span>

        <div className="min-w-0 pr-4">
          <p className="text-[13.5px] font-medium text-gray-900 truncate group-hover:text-primary-700 leading-snug">{task.title}</p>
        </div>

        <span className="text-[12.5px] text-gray-600">{typeLabel}</span>

        <span className={`text-[12.5px] ${dueCls}`}>
          {due ? due.text : '—'}
        </span>

        <span className={`text-[12.5px] font-medium ${statusCls}`}>{statusLabel}</span>

        <ChevronRight size={13} className="text-gray-300 group-hover:text-gray-500 transition-colors justify-self-end" />
      </div>
    </Link>
  );
}

export function SectionGroup({
  section, tasks, slug, isOwner, collapsed, onToggle, showHeader,
  onTaskEdit, onTaskPublish, onTaskArchive, onTaskDelete, onTaskShare, canEditTask,
}: {
  section: WorkspaceTaskSection | null;
  tasks: WorkspaceTask[];
  slug: string;
  isOwner: boolean;
  collapsed: boolean;
  onToggle: () => void;
  showHeader: boolean;
  onTaskEdit: (t: WorkspaceTask) => void;
  onTaskPublish: (t: WorkspaceTask) => void;
  onTaskArchive: (t: WorkspaceTask) => void;
  onTaskDelete: (t: WorkspaceTask) => void;
  onTaskShare?: (t: WorkspaceTask) => void;
  canEditTask?: (t: WorkspaceTask) => boolean;
}) {
  const colorKey = section?.color ?? 'gray';
  const meta = SECTION_COLORS[colorKey] ?? SECTION_COLORS.gray;

  return (
    <div>
      {section && showHeader && (
        <button
          onClick={onToggle}
          className={`w-full flex items-center gap-2 px-5 py-2 border-b border-gray-100 hover:bg-gray-50/60 transition-colors ${meta.header}`}
        >
          <Layers size={11} />
          <span className="text-[12px] font-semibold flex-1 text-left">{section.title}</span>
          {section.description && <span className="text-[11px] opacity-60 hidden sm:block truncate max-w-[160px]">{section.description}</span>}
          <span className="text-[11px] opacity-50 shrink-0">{tasks.length}</span>
          {collapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
        </button>
      )}
      {!collapsed && tasks.map((task, i) =>
        isOwner
          ? <MentorTableRow key={task.id} task={task} slug={slug} index={i + 1}
              onEdit={() => onTaskEdit(task)}
              onPublish={() => onTaskPublish(task)}
              onArchive={() => onTaskArchive(task)}
              onDelete={() => onTaskDelete(task)}
              onShare={onTaskShare ? () => onTaskShare(task) : undefined}
              canEdit={canEditTask ? canEditTask(task) : true}
            />
          : <StudentTableRow key={task.id} task={task} slug={slug} index={i + 1} />
      )}
    </div>
  );
}
