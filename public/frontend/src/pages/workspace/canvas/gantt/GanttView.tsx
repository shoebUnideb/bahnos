import { useState, useMemo, useEffect, useCallback } from 'react';
import type { WorkspaceNode } from '../../../../types/canvas';
import { GanttRow } from './GanttRow';

type Zoom = 'week' | 'month' | 'quarter';

const LEFT_WIDTH = 232;
const DAY_WIDTH: Record<Zoom, number> = { week: 36, month: 12, quarter: 5 };
const ROW_H = 40;

// ── date helpers ─────────────────────────────────────────────────────────────
const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const diffDays = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);
const startOfDay = (d: Date) => { const r = new Date(d); r.setHours(0, 0, 0, 0); return r; };

// ── tree sort ─────────────────────────────────────────────────────────────────
function buildTree(nodes: WorkspaceNode[]): { node: WorkspaceNode; depth: number }[] {
  const result: { node: WorkspaceNode; depth: number }[] = [];
  const visited = new Set<number>();

  const addNode = (node: WorkspaceNode, depth: number) => {
    if (visited.has(node.id)) return;
    visited.add(node.id);
    result.push({ node, depth });
    nodes
      .filter(n => n.parent === node.id)
      .sort((a, b) => a.order - b.order)
      .forEach(c => addNode(c, depth + 1));
  };

  nodes.filter(n => n.parent == null).sort((a, b) => a.order - b.order).forEach(r => addNode(r, 0));
  nodes.filter(n => !visited.has(n.id)).forEach(n => result.push({ node: n, depth: 1 }));
  return result;
}

// ── component ────────────────────────────────────────────────────────────────
interface Props {
  nodes: WorkspaceNode[];
  canEdit: boolean;
  onSelect: (node: WorkspaceNode) => void;
  onUpdate: (nodeId: number, changes: Partial<WorkspaceNode>) => void;
}

export function GanttView({ nodes, canEdit, onSelect, onUpdate }: Props) {
  const [zoom, setZoom] = useState<Zoom>('month');
  const [dragging, setDragging] = useState<{
    nodeId: number; startMouseX: number; originalDueDate: string; deltaDays: number;
  } | null>(null);

  const dayWidth = DAY_WIDTH[zoom];
  const today = useMemo(() => startOfDay(new Date()), []);

  // ── timeline range ────────────────────────────────────────────────────────
  const { timelineStart, timelineEnd } = useMemo(() => {
    const buf = zoom === 'week' ? 14 : zoom === 'month' ? 30 : 60;
    const dates = nodes.filter(n => n.due_date).map(n => new Date(n.due_date! + 'T00:00:00'));

    let start = addDays(today, -buf);
    let end   = addDays(today, buf * 2);

    if (dates.length > 0) {
      const min = new Date(Math.min(...dates.map(d => d.getTime())));
      const max = new Date(Math.max(...dates.map(d => d.getTime())));
      start = addDays(min, -buf);
      end   = addDays(max, buf);
      if (start > today) start = addDays(today, -7);
      if (end   < today) end   = addDays(today, 14);
    }
    return { timelineStart: startOfDay(start), timelineEnd: startOfDay(end) };
  }, [nodes, zoom, today]);

  const totalDays   = diffDays(timelineStart, timelineEnd) + 1;
  const todayOffset = diffDays(timelineStart, today) * dayWidth;

  // ── ticks ─────────────────────────────────────────────────────────────────
  const ticks = useMemo(() =>
    Array.from({ length: totalDays }, (_, i) => addDays(timelineStart, i)),
  [timelineStart, totalDays]);

  // top header: month-year groups
  const monthGroups = useMemo(() => {
    const groups: { label: string; days: number }[] = [];
    let curr = { label: '', days: 0 };
    ticks.forEach(d => {
      const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
      if (label !== curr.label) {
        if (curr.days > 0) groups.push({ ...curr });
        curr = { label, days: 1 };
      } else {
        curr.days++;
      }
    });
    if (curr.days > 0) groups.push(curr);
    return groups;
  }, [ticks]);

  // bottom header: day / week / month ticks
  const bottomTicks = useMemo((): { i: number; label: string; isWeekend: boolean }[] => {
    if (zoom === 'week') {
      return ticks.map((d, i) => ({
        i, label: d.getDate().toString(),
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
      }));
    }
    if (zoom === 'month') {
      return ticks
        .map((d, i) => ({ d, i }))
        .filter(({ i }) => i % 7 === 0)
        .map(({ d, i }) => ({
          i, label: `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}`,
          isWeekend: false,
        }));
    }
    // quarter: first of each month
    return ticks
      .map((d, i) => ({ d, i }))
      .filter(({ d }) => d.getDate() === 1)
      .map(({ d, i }) => ({
        i, label: d.toLocaleString('en-US', { month: 'short' }),
        isWeekend: false,
      }));
  }, [ticks, zoom]);

  // ── rows ──────────────────────────────────────────────────────────────────
  const treeNodes = useMemo(() => buildTree(nodes), [nodes]);
  const dateRows  = useMemo(() => treeNodes.filter(r => r.node.due_date), [treeNodes]);
  const noDateRows = useMemo(() =>
    treeNodes.filter(r => !r.node.due_date).map(r => ({ ...r, depth: 0 })),
  [treeNodes]);

  // ── drag ─────────────────────────────────────────────────────────────────
  const handleBarMouseDown = useCallback((nodeId: number, e: React.MouseEvent) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node?.due_date) return;
    e.preventDefault();
    setDragging({ nodeId, startMouseX: e.clientX, originalDueDate: node.due_date, deltaDays: 0 });
  }, [nodes]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      const deltaDays = Math.round((e.clientX - dragging.startMouseX) / dayWidth);
      setDragging(prev => prev ? { ...prev, deltaDays } : null);
    };
    const onUp = () => {
      if (dragging.deltaDays !== 0) {
        const d = new Date(dragging.originalDueDate + 'T00:00:00');
        d.setDate(d.getDate() + dragging.deltaDays);
        onUpdate(dragging.nodeId, { due_date: d.toISOString().slice(0, 10) });
      }
      setDragging(null);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, [dragging, dayWidth, onUpdate]);

  // ── shared row props ──────────────────────────────────────────────────────
  const rowProps = { leftWidth: LEFT_WIDTH, dayWidth, timelineStart, totalDays, todayOffset, canEdit };

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <div className="h-full overflow-auto relative select-none bg-white">
      <div style={{ minWidth: LEFT_WIDTH + totalDays * dayWidth }}>

        {/* ── Sticky header ───────────────────────────────────────────────── */}
        <div className="sticky top-0 z-20 bg-white border-b border-gray-200">

          {/* Row 1: month-year groups */}
          <div className="flex border-b border-gray-100" style={{ height: 28 }}>
            <div
              style={{ width: LEFT_WIDTH }}
              className="sticky left-0 z-30 bg-white border-r border-gray-100 shrink-0"
            />
            {monthGroups.map((g, i) => (
              <div
                key={i}
                style={{ width: g.days * dayWidth, flexShrink: 0 }}
                className="flex items-center px-2 text-[10.5px] font-semibold text-gray-500 border-r border-gray-200 overflow-hidden whitespace-nowrap"
              >
                {g.label}
              </div>
            ))}
          </div>

          {/* Row 2: day/week/month ticks + today pin */}
          <div className="flex relative" style={{ height: 28 }}>
            <div
              style={{ width: LEFT_WIDTH }}
              className="sticky left-0 z-30 bg-white border-r border-gray-100 shrink-0"
            />
            {/* Today marker in header */}
            {todayOffset >= 0 && todayOffset <= totalDays * dayWidth && (
              <div
                style={{ left: LEFT_WIDTH + todayOffset }}
                className="absolute top-0 bottom-0 w-0.5 bg-primary-500 z-20 pointer-events-none"
              />
            )}
            {/* Tick labels */}
            <div className="relative shrink-0" style={{ width: totalDays * dayWidth }}>
              {bottomTicks.map(({ i, label, isWeekend }) => (
                <div
                  key={i}
                  style={{
                    left: i * dayWidth,
                    width: zoom === 'week' ? dayWidth : 'auto',
                  }}
                  className={[
                    'absolute top-0 h-full flex items-center border-l',
                    zoom === 'week' ? 'justify-center border-gray-100' : 'pl-1 border-gray-200',
                    isWeekend ? 'bg-gray-50/80 text-gray-400' : 'text-gray-500',
                  ].join(' ')}
                >
                  <span className="text-[10px]">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Date rows ───────────────────────────────────────────────────── */}
        {dateRows.map(({ node, depth }) => (
          <GanttRow
            key={node.id}
            node={node}
            depth={depth}
            {...rowProps}
            dragDeltaDays={dragging?.nodeId === node.id ? dragging.deltaDays : 0}
            onSelect={() => onSelect(node)}
            onBarMouseDown={(e) => handleBarMouseDown(node.id, e)}
          />
        ))}

        {/* ── No-date section ──────────────────────────────────────────────── */}
        {noDateRows.length > 0 && (
          <>
            <div
              className="flex border-b border-gray-200 bg-gray-50"
              style={{ height: ROW_H - 12 }}
            >
              <div
                style={{ width: LEFT_WIDTH }}
                className="sticky left-0 z-10 bg-gray-50 border-r border-gray-100 flex items-center px-3"
              >
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                  No due date
                </span>
              </div>
            </div>
            {noDateRows.map(({ node, depth }) => (
              <GanttRow
                key={node.id}
                node={node}
                depth={depth}
                {...rowProps}
                dragDeltaDays={0}
                noDate
                onSelect={() => onSelect(node)}
                onBarMouseDown={() => {}}
              />
            ))}
          </>
        )}

        {/* Empty state */}
        {dateRows.length === 0 && noDateRows.length === 0 && (
          <div className="flex items-center justify-center py-24 text-[13px] text-gray-400">
            No nodes yet.
          </div>
        )}
      </div>

      {/* ── Zoom controls ────────────────────────────────────────────────── */}
      <div className="absolute bottom-4 right-4 z-30 flex items-center gap-0.5 bg-white border border-gray-200 rounded-lg shadow-sm p-0.5">
        {(['week', 'month', 'quarter'] as Zoom[]).map(z => (
          <button
            key={z}
            onClick={() => setZoom(z)}
            className={[
              'px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors capitalize',
              zoom === z ? 'bg-gray-100 text-gray-900' : 'text-gray-500 hover:text-gray-700',
            ].join(' ')}
          >
            {z}
          </button>
        ))}
      </div>
    </div>
  );
}
