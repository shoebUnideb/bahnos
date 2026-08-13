import type { WorkspaceNode } from '../../../../types/canvas';

const BAR_COLOR: Record<string, string> = {
  todo:        'bg-gray-300',
  in_progress: 'bg-blue-400',
  blocked:     'bg-amber-400',
  done:        'bg-green-400',
};

const TYPE_DOT: Record<string, string> = {
  experiment:  'bg-purple-400',
  milestone:   'bg-amber-400',
  deliverable: 'bg-blue-400',
  meeting:     'bg-green-400',
  note:        'bg-gray-300',
  task:        'bg-indigo-400',
};

const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const diffDays = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);

interface Props {
  node: WorkspaceNode;
  depth: number;
  leftWidth: number;
  dayWidth: number;
  timelineStart: Date;
  totalDays: number;
  todayOffset: number;
  dragDeltaDays: number;
  canEdit: boolean;
  noDate?: boolean;
  onSelect: () => void;
  onBarMouseDown: (e: React.MouseEvent) => void;
}

export function GanttRow({
  node, depth, leftWidth, dayWidth, timelineStart, totalDays,
  todayOffset, dragDeltaDays, canEdit, noDate, onSelect, onBarMouseDown,
}: Props) {

  const bar = (() => {
    if (noDate || !node.due_date) return null;
    const dueDate = new Date(node.due_date + 'T00:00:00');
    const effortDays = Math.max(1, node.effort_points ?? 1);
    const barStart = addDays(dueDate, -(effortDays - 1));
    const left = (diffDays(timelineStart, barStart) + dragDeltaDays) * dayWidth;
    const width = Math.max(dayWidth, effortDays * dayWidth);
    return { left, width };
  })();

  return (
    <div
      className="flex h-10 border-b border-gray-100 hover:bg-gray-50/50 group cursor-pointer"
      onClick={onSelect}
    >
      {/* Label — sticky left */}
      <div
        style={{ width: leftWidth }}
        className="sticky left-0 z-10 bg-white group-hover:bg-gray-50/50 border-r border-gray-100 flex items-center px-3 gap-1.5 shrink-0"
      >
        <div style={{ width: depth * 14, flexShrink: 0 }} />
        <span className={`w-2 h-2 rounded-full shrink-0 ${TYPE_DOT[node.node_type] ?? 'bg-gray-300'}`} />
        <span className="text-[12px] text-gray-700 truncate flex-1 min-w-0">{node.title}</span>
        {node.assignee && (
          <div className="w-5 h-5 rounded-[4px] overflow-hidden bg-primary-100 flex items-center justify-center text-[9px] font-bold text-primary-700 shrink-0">
            {node.assignee.avatar
              ? <img src={node.assignee.avatar} alt={node.assignee.full_name} className="w-full h-full object-cover" />
              : node.assignee.full_name.charAt(0).toUpperCase()
            }
          </div>
        )}
      </div>

      {/* Timeline area */}
      <div
        className="relative flex-1 flex items-center"
        style={{ minWidth: totalDays * dayWidth }}
      >
        {/* Today line */}
        {todayOffset >= 0 && todayOffset <= totalDays * dayWidth && (
          <div
            style={{ left: todayOffset }}
            className="absolute top-0 bottom-0 w-px bg-primary-400/40 z-10 pointer-events-none"
          />
        )}

        {/* Bar */}
        {bar && (
          <div
            style={{ left: bar.left, width: bar.width }}
            className={[
              'absolute h-[18px] rounded-md select-none',
              BAR_COLOR[node.status] ?? 'bg-gray-300',
              canEdit ? 'cursor-grab active:cursor-grabbing' : '',
              dragDeltaDays !== 0 ? 'opacity-80 ring-2 ring-white/60' : '',
            ].join(' ')}
            onMouseDown={canEdit ? (e) => { e.stopPropagation(); onBarMouseDown(e); } : undefined}
            onClick={(e) => { e.stopPropagation(); onSelect(); }}
          />
        )}
      </div>
    </div>
  );
}
