import { useDroppable } from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import type { WorkspaceNode, NodeStatusDef } from '../../../../types/canvas';
import { KanbanCard } from './KanbanCard';

interface Props {
  status: NodeStatusDef;
  nodes: WorkspaceNode[];
  canAdd: boolean;
  onSelect: (node: WorkspaceNode) => void;
  onDelete: (nodeId: number) => void;
  onUpdate: (nodeId: number, changes: Partial<WorkspaceNode>) => void;
  onAddCard: (status: string) => void;
}

export function KanbanColumn({ status, nodes, canAdd, onSelect, onDelete, onUpdate, onAddCard }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: status.slug });

  const sorted = [...nodes].sort((a, b) => a.order - b.order);

  const handleMoveUp = (node: WorkspaceNode, idx: number) => {
    if (idx === 0) return;
    const prev = sorted[idx - 1];
    onUpdate(node.id, { order: prev.order });
    onUpdate(prev.id, { order: node.order });
  };

  const handleMoveDown = (node: WorkspaceNode, idx: number) => {
    if (idx === sorted.length - 1) return;
    const next = sorted[idx + 1];
    onUpdate(node.id, { order: next.order });
    onUpdate(next.id, { order: node.order });
  };

  return (
    <div className="flex flex-col w-[272px] shrink-0 rounded-lg overflow-hidden h-full">

      {/* Column header */}
      <div className="flex items-center gap-2 px-3 py-2.5 bg-[#ECEEF0]">
        <span className="text-[11.5px] font-semibold tracking-wide text-gray-600 uppercase">
          {status.name}
        </span>
        <span className="text-[11px] font-semibold text-gray-500 bg-[#DDDEE1] px-1.5 py-0.5 rounded">
          {nodes.length}
        </span>
      </div>

      {/* Drop zone — fills remaining height */}
      <div
        ref={setNodeRef}
        className={[
          'flex flex-col gap-2 px-2 pt-1 pb-1 flex-1 overflow-y-auto transition-colors bg-[#ECEEF0]',
          isOver ? 'bg-blue-50' : '',
        ].join(' ')}
      >
        {sorted.map((node, idx) => (
          <KanbanCard
            key={node.id}
            node={node}
            onSelect={onSelect}
            onDelete={onDelete}
            onMoveUp={idx > 0 ? () => handleMoveUp(node, idx) : undefined}
            onMoveDown={idx < sorted.length - 1 ? () => handleMoveDown(node, idx) : undefined}
          />
        ))}
      </div>

      {/* Create button at bottom */}
      {canAdd && (
        <button
          onClick={() => onAddCard(status.slug)}
          className="flex items-center gap-1.5 px-3 py-2.5 text-[12.5px] text-gray-500 hover:text-gray-800 hover:bg-[#DDDEE1] bg-[#ECEEF0] transition-colors shrink-0"
        >
          <Plus size={13} />
          Create
        </button>
      )}
    </div>
  );
}

