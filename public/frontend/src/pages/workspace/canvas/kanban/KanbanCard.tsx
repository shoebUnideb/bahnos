import { useRef, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { MoreHorizontal, Pencil, CheckSquare, Copy, Trash2, ChevronUp, ChevronDown, GitBranch, PlusCircle } from 'lucide-react';
import type { WorkspaceNode } from '../../../../types/canvas';

const AVATAR_COLORS = [
  'bg-blue-500', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500',
  'bg-rose-500',  'bg-cyan-500',  'bg-indigo-500',  'bg-teal-500',
];

function avatarColor(id: number) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

function initials(name: string) {
  return name.split(' ').slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('');
}

interface Props {
  node: WorkspaceNode;
  onSelect: (node: WorkspaceNode) => void;
  onDelete: (nodeId: number) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  isOverlay?: boolean;
}

export function KanbanCard({ node, onSelect, onDelete, onMoveUp, onMoveDown, isOverlay = false }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: String(node.id),
  });

  const style = { transform: CSS.Translate.toString(transform) };

  const stopDrag = (e: React.PointerEvent | React.MouseEvent) => e.stopPropagation();

  const menuItems = [
    {
      icon: <Pencil size={13} />,
      label: 'Open',
      action: () => { setMenuOpen(false); onSelect(node); },
    },
    {
      icon: <Copy size={13} />,
      label: 'Copy key',
      action: () => { navigator.clipboard.writeText('#' + node.id); setMenuOpen(false); },
    },
    ...(onMoveUp ? [{
      icon: <ChevronUp size={13} />,
      label: 'Move up',
      action: () => { onMoveUp(); setMenuOpen(false); },
    }] : []),
    ...(onMoveDown ? [{
      icon: <ChevronDown size={13} />,
      label: 'Move down',
      action: () => { onMoveDown(); setMenuOpen(false); },
    }] : []),
    {
      icon: <PlusCircle size={13} />,
      label: 'Add child node',
      action: () => { setMenuOpen(false); onSelect(node); },
    },
    {
      icon: <GitBranch size={13} />,
      label: 'Set parent node',
      action: () => { setMenuOpen(false); onSelect(node); },
    },
  ];

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        onClick={e => { if (!isDragging) { e.stopPropagation(); onSelect(node); } }}
        className={[
          'group relative bg-white rounded-md border border-gray-200 px-3 pt-2.5 pb-2.5 select-none',
          isOverlay
            ? 'shadow-xl rotate-[1.5deg] cursor-grabbing'
            : isDragging
              ? 'opacity-40 cursor-grabbing shadow-md'
              : 'cursor-grab hover:shadow-sm hover:border-gray-300 transition-all',
        ].join(' ')}
      >
        {/* Title row */}
        <div className="flex items-start gap-1 mb-3">
          <p className="flex-1 min-w-0 text-[13.5px] font-normal text-gray-800 leading-snug line-clamp-3">
            {node.title}
          </p>
          <div className="flex items-center gap-0.5 shrink-0 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onPointerDown={stopDrag}
              onClick={e => { e.stopPropagation(); onSelect(node); }}
              className="p-0.5 text-gray-400 hover:text-gray-600 rounded"
              title="Open detail"
            >
              <Pencil size={11} />
            </button>
            <button
              onPointerDown={stopDrag}
              onClick={e => { e.stopPropagation(); setMenuOpen(o => !o); }}
              className="p-0.5 text-gray-400 hover:text-gray-600 rounded"
              title="More actions"
            >
              <MoreHorizontal size={13} />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-2.5">
            {/* Node ID */}
            <div className="flex items-center gap-1">
              <CheckSquare size={12} className="text-blue-500 shrink-0" />
              <span className="text-[11px] text-blue-600 font-medium">#{node.id}</span>
            </div>
            {/* Checklist count */}
            {node.checklist_count > 0 && (
              <div className="flex items-center gap-0.5 text-gray-400">
                <CheckSquare size={11} className="shrink-0" />
                <span className="text-[11px]">{node.checklist_count}</span>
              </div>
            )}
          </div>
          {/* Square avatar — creator → assignee → placeholder */}
          {(() => {
            const person = node.created_by ?? node.assignee;
            if (!person) {
              return (
                <div className="w-6 h-6 rounded-[4px] bg-gray-200 shrink-0" />
              );
            }
            return person.avatar
              ? <img
                  src={person.avatar}
                  alt={person.full_name}
                  title={person.full_name}
                  className="w-6 h-6 rounded-[4px] object-cover shrink-0"
                />
              : <div
                  className={`w-6 h-6 rounded-[4px] flex items-center justify-center text-[9px] font-bold text-white shrink-0 ${avatarColor(person.id)}`}
                  title={person.full_name}
                >
                  {initials(person.full_name)}
                </div>;
          })()}
        </div>

        {/* Dropdown backdrop */}
        {menuOpen && (
          <div
            className="fixed inset-0 z-20"
            onPointerDown={e => { e.stopPropagation(); setMenuOpen(false); }}
          />
        )}

        {/* Dropdown menu */}
        {menuOpen && (
          <div
            className="absolute top-7 right-1 z-30 bg-white border border-gray-200 rounded-md shadow-lg py-1 w-44"
            onPointerDown={stopDrag}
            onClick={e => e.stopPropagation()}
          >
            {menuItems.map(item => (
              <button
                key={item.label}
                onClick={item.action}
                className="w-full text-left flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <span className="text-gray-400">{item.icon}</span>
                {item.label}
              </button>
            ))}
            <hr className="my-1 border-gray-100" />
            <button
              onClick={() => { setMenuOpen(false); setConfirmDelete(true); }}
              className="w-full text-left flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-red-600 hover:bg-red-50 transition-colors"
            >
              <Trash2 size={13} />
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Delete confirmation */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setConfirmDelete(false)}
        >
          <div
            className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-[16px] font-semibold text-gray-900 mb-1">Delete node?</h3>
            <p className="text-[13.5px] text-gray-500 mb-5">
              "{node.title}" will be permanently deleted.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 text-[13px] font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => { onDelete(node.id); setConfirmDelete(false); }}
                className="px-4 py-2 text-[13px] font-medium text-white bg-red-500 hover:bg-red-600 rounded-md transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
