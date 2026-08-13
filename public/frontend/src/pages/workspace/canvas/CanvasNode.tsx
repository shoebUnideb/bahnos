import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { WorkspaceNode } from '../../../types/canvas';

const STATUS_DOT: Record<string, string> = {
  todo:        'bg-gray-300',
  in_progress: 'bg-blue-500',
  blocked:     'bg-red-500',
  done:        'bg-green-500',
};

const TYPE_LABEL: Record<string, string> = {
  experiment:  'Experiment',
  milestone:   'Milestone',
  deliverable: 'Deliverable',
  meeting:     'Meeting',
  note:        'Note',
  task:        'Task',
};

const TYPE_PILL: Record<string, string> = {
  experiment:  'bg-purple-50 text-purple-600',
  milestone:   'bg-amber-50 text-amber-600',
  deliverable: 'bg-blue-50 text-blue-600',
  meeting:     'bg-green-50 text-green-600',
  note:        'bg-gray-50 text-gray-500',
  task:        'bg-indigo-50 text-indigo-600',
};

export const CanvasNode = memo(({ data, selected }: NodeProps) => {
  const node = data.node as WorkspaceNode;

  return (
    <div
      className={[
        'bg-white rounded-xl w-[190px] cursor-pointer transition-all select-none',
        selected
          ? 'border border-primary-400 shadow-[0_0_0_3px_rgba(99,102,241,0.15),0_4px_16px_rgba(0,0,0,0.1)]'
          : 'border border-gray-200 shadow-sm hover:shadow-md hover:border-gray-300',
      ].join(' ')}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-white !border-2 !border-gray-300 hover:!border-primary-500 hover:!bg-primary-50 transition-colors"
      />

      {/* Header: code + status dot */}
      <div className="flex items-center justify-between px-3 pt-2.5 pb-0.5">
        <span className="text-[9.5px] font-mono text-gray-400 tracking-wide">
          #{String(node.id).padStart(3, '0')}
        </span>
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[node.status] ?? 'bg-gray-300'}`}
          title={node.status}
        />
      </div>

      {/* Title */}
      <p className="px-3 pt-1 pb-2 text-[12.5px] font-semibold text-gray-900 leading-snug line-clamp-2">
        {node.title}
      </p>

      {/* Footer: type pill + due date + assignee */}
      <div className="flex items-center justify-between px-3 pb-2.5 gap-1">
        <span className={`text-[9.5px] font-medium px-1.5 py-0.5 rounded-md shrink-0 ${TYPE_PILL[node.node_type] ?? 'bg-gray-50 text-gray-500'}`}>
          {TYPE_LABEL[node.node_type] ?? node.node_type}
        </span>
        <div className="flex items-center gap-1.5 min-w-0">
          {node.due_date && (
            <span className="text-[9.5px] text-gray-400 shrink-0">
              {new Date(node.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          )}
          {node.assignee && (
            <div
              className="w-[20px] h-[20px] rounded-[4px] overflow-hidden bg-primary-100 flex items-center justify-center text-[8px] font-bold text-primary-700 shrink-0"
              title={node.assignee.full_name}
            >
              {node.assignee.avatar
                ? <img src={node.assignee.avatar} alt={node.assignee.full_name} className="w-full h-full object-cover" />
                : node.assignee.full_name.charAt(0).toUpperCase()
              }
            </div>
          )}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-white !border-2 !border-gray-300 hover:!border-primary-500 hover:!bg-primary-50 transition-colors"
      />
    </div>
  );
});

CanvasNode.displayName = 'CanvasNode';
