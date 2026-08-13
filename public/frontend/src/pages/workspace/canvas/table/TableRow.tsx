import type { WorkspaceNode, NodeStatusDef } from '../../../../types/canvas';

const PRIORITY_DOT: Record<string, string> = {
  low: 'bg-gray-300', medium: 'bg-blue-400', high: 'bg-amber-400', critical: 'bg-red-500',
};

const TYPE_LABEL: Record<string, string> = {
  experiment: 'Experiment', milestone: 'Milestone', deliverable: 'Deliverable',
  meeting: 'Meeting', note: 'Note', task: 'Task',
};

function fmtHours(h: number | null | undefined): string {
  if (h == null || h === 0) return '—';
  return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const cell = 'py-2 px-3 border-r border-gray-100 whitespace-nowrap';
const empty = <span className="text-[12.5px] text-gray-300">—</span>;

interface Props {
  index: number;
  node: WorkspaceNode;
  allNodes: WorkspaceNode[];
  statuses: NodeStatusDef[];
  selected: boolean;
  onSelect: (node: WorkspaceNode) => void;
  onChecked: (nodeId: number, checked: boolean) => void;
}

export function TableRow({ index, node, allNodes, statuses, selected, onSelect, onChecked }: Props) {
  const parentNode = node.parent != null ? allNodes.find(n => n.id === node.parent) : null;
  const statusDef  = statuses.find(s => s.slug === node.status);
  const statusName = statusDef?.name ?? node.status;
  const labelNames = node.labels?.length ? node.labels.map(l => l.name).join(', ') : null;

  return (
    <tr
      className={['border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer',
        selected ? 'bg-primary-50/30' : ''].join(' ')}
      onClick={() => onSelect(node)}
    >
      {/* Checkbox */}
      <td className={`${cell} w-8 pl-3`} onClick={e => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={selected}
          onChange={e => onChecked(node.id, e.target.checked)}
          className="w-3.5 h-3.5 rounded border-gray-300 text-primary-600 focus:ring-primary-300 cursor-pointer"
        />
      </td>

      {/* # */}
      <td className={`${cell} w-8 text-[11px] text-gray-400 font-mono select-none`}>{index}</td>

      {/* Title */}
      <td className="py-2 px-3 border-r border-gray-100 min-w-[220px] max-w-[300px]">
        <span className="text-[13px] text-gray-900 line-clamp-1">{node.title}</span>
      </td>

      {/* Type */}
      <td className={`${cell} min-w-[100px]`}>
        <span className="text-[12.5px] text-gray-500">{TYPE_LABEL[node.node_type] ?? node.node_type}</span>
      </td>

      {/* Status */}
      <td className={`${cell} min-w-[110px]`}>
        <span className="text-[12.5px] text-gray-600">{statusName}</span>
      </td>

      {/* Priority */}
      <td className={`${cell} min-w-[90px]`}>
        <div className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${PRIORITY_DOT[node.priority] ?? 'bg-gray-300'}`} />
          <span className="text-[12.5px] text-gray-600 capitalize">{node.priority}</span>
        </div>
      </td>

      {/* Assignee */}
      <td className={`${cell} min-w-[140px]`}>
        {node.assignee ? (
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-[4px] overflow-hidden bg-primary-100 flex items-center justify-center text-[9px] font-bold text-primary-700 shrink-0">
              {node.assignee.avatar
                ? <img src={node.assignee.avatar} alt={node.assignee.full_name} className="w-full h-full object-cover" />
                : node.assignee.full_name.charAt(0).toUpperCase()
              }
            </div>
            <span className="text-[12.5px] text-gray-700 truncate max-w-[110px]">{node.assignee.full_name}</span>
          </div>
        ) : empty}
      </td>

      {/* Due date */}
      <td className={`${cell} min-w-[110px]`}>
        {node.due_date
          ? <span className="text-[12.5px] text-gray-600">{fmtDate(node.due_date)}</span>
          : empty}
      </td>

      {/* Time estimate */}
      <td className={`${cell} min-w-[90px]`}>
        <span className="text-[12.5px] text-gray-600">{fmtHours(node.time_estimate)}</span>
      </td>

      {/* Time logged */}
      <td className={`${cell} min-w-[100px]`}>
        <span className="text-[12.5px] text-gray-600">{fmtHours(node.time_logged)}</span>
      </td>

      {/* Effort */}
      <td className={`${cell} min-w-[80px]`}>
        {node.effort_points != null
          ? <span className="text-[12.5px] text-gray-600">{node.effort_points} pt</span>
          : empty}
      </td>

      {/* Labels */}
      <td className="py-2 px-3 border-r border-gray-100 min-w-[140px] max-w-[200px]">
        {labelNames
          ? <span className="text-[12.5px] text-gray-600 truncate block">{labelNames}</span>
          : empty}
      </td>

      {/* Children */}
      <td className={`${cell} min-w-[80px]`}>
        {node.children_count > 0
          ? <span className="text-[12.5px] text-gray-600">{node.children_count}</span>
          : empty}
      </td>

      {/* Checklist */}
      <td className={`${cell} min-w-[90px]`}>
        {node.checklist_count > 0
          ? <span className="text-[12.5px] text-gray-600">{node.checklist_count}</span>
          : empty}
      </td>

      {/* Permission */}
      <td className={`${cell} min-w-[100px]`}>
        {node.permission_override
          ? <span className="text-[12.5px] text-gray-600 capitalize">{node.permission_override}</span>
          : <span className="text-[12.5px] text-gray-400">Inherit</span>}
      </td>

      {/* Parent */}
      <td className="py-2 px-3 border-r border-gray-100 min-w-[150px] max-w-[180px]">
        {parentNode
          ? <span className="text-[12.5px] text-gray-600 truncate block">{parentNode.title}</span>
          : empty}
      </td>

      {/* Linked task */}
      <td className="py-2 px-3 border-r border-gray-100 min-w-[150px] max-w-[180px]">
        {node.linked_task
          ? <span className="text-[12.5px] text-indigo-500 truncate block">{node.linked_task.title}</span>
          : empty}
      </td>

      {/* Created by */}
      <td className={`${cell} min-w-[140px]`}>
        {node.created_by ? (
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-full bg-gray-100 flex items-center justify-center text-[9px] font-bold text-gray-600 shrink-0">
              {node.created_by.full_name.charAt(0).toUpperCase()}
            </div>
            <span className="text-[12.5px] text-gray-700 truncate max-w-[110px]">{node.created_by.full_name}</span>
          </div>
        ) : empty}
      </td>

      {/* Updated */}
      <td className={`${cell} min-w-[120px]`}>
        <span className="text-[12px] text-gray-400">{fmtDate(node.updated_at)}</span>
      </td>

      {/* Created */}
      <td className={`${cell} min-w-[120px]`}>
        <span className="text-[12px] text-gray-400">{fmtDate(node.created_at)}</span>
      </td>
    </tr>
  );
}
