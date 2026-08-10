import { useState, useRef, useEffect } from 'react';
import { Columns2, ChevronDown, Settings2 } from 'lucide-react';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensors,
  useSensor,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import type { WorkspaceNode, NodeStatusDef } from '../../../../types/canvas';
import { KanbanColumn } from './KanbanColumn';
import { KanbanCard } from './KanbanCard';

interface Props {
  nodes: WorkspaceNode[];
  statuses: NodeStatusDef[];
  workspaceId: number;
  canAdd: boolean;
  canManageStatuses?: boolean;
  onManageStatuses?: () => void;
  onSelect: (node: WorkspaceNode) => void;
  onUpdate: (nodeId: number, changes: Partial<WorkspaceNode>) => void;
  onDelete: (nodeId: number) => void;
  onAddCard: (status: string) => void;
}

function defaultVisible(statuses: NodeStatusDef[], nodes: WorkspaceNode[]): Set<string> {
  const slugsWithNodes = new Set(nodes.map(n => n.status));
  const result = new Set(
    statuses.filter(s => s.is_default || slugsWithNodes.has(s.slug)).map(s => s.slug)
  );
  // Always include at least the first status if nothing qualifies
  if (result.size === 0 && statuses.length > 0) result.add(statuses[0].slug);
  return result;
}

export function KanbanView({ nodes, statuses, workspaceId, canAdd, canManageStatuses, onManageStatuses, onSelect, onUpdate, onDelete, onAddCard }: Props) {
  const storageKey = `kanban_cols_${workspaceId}`;
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const [visibleSlugs, setVisibleSlugs] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed: string[] = JSON.parse(saved);
        if (parsed.length > 0) return new Set(parsed);
      }
    } catch {}
    return defaultVisible(statuses, nodes);
  });

  // Re-compute defaults when statuses first load (empty → populated)
  useEffect(() => {
    if (statuses.length === 0) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) setVisibleSlugs(defaultVisible(statuses, nodes));
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statuses.length]);

  useEffect(() => {
    if (!colsOpen) return;
    const handler = (e: MouseEvent) => {
      if (!dropdownRef.current?.contains(e.target as Node)) setColsOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [colsOpen]);

  const toggleColumn = (slug: string) => {
    setVisibleSlugs(prev => {
      const next = new Set(prev);
      next.has(slug) ? next.delete(slug) : next.add(slug);
      localStorage.setItem(storageKey, JSON.stringify([...next]));
      return next;
    });
  };

  const showAll = () => {
    const s = new Set(statuses.map(x => x.slug));
    setVisibleSlugs(s);
    localStorage.setItem(storageKey, JSON.stringify([...s]));
  };

  const showWithNodes = () => {
    const s = defaultVisible(statuses, nodes);
    setVisibleSlugs(s);
    localStorage.setItem(storageKey, JSON.stringify([...s]));
  };

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
  );

  const activeNode = activeId ? nodes.find(n => String(n.id) === activeId) ?? null : null;
  const visibleStatuses = statuses.filter(s => visibleSlugs.has(s.slug));

  const handleDragStart = ({ active }: DragStartEvent) => setActiveId(String(active.id));

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    if (!over) return;
    const newStatus = over.id as string;
    const node = nodes.find(n => String(n.id) === String(active.id));
    if (node && node.status !== newStatus) {
      onUpdate(node.id, { status: newStatus });
    }
  };

  const nodeCountFor = (slug: string) => nodes.filter(n => n.status === slug).length;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Slim toolbar */}
      <div className="flex items-center gap-2 px-4 py-1.5 border-b border-gray-100 bg-white shrink-0">
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setColsOpen(v => !v)}
            className="flex items-center gap-1.5 h-7 px-2.5 border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors text-[11.5px] font-medium"
          >
            <Columns2 size={13} />
            <span>Columns ({visibleSlugs.size}/{statuses.length})</span>
            <ChevronDown size={10} />
          </button>

          {colsOpen && (
            <div className="absolute left-0 top-8 bg-white border border-gray-200 rounded-xl shadow-lg z-30 w-52 overflow-hidden">
              <div className="overflow-y-auto max-h-72">
                {statuses.map(s => {
                  const count = nodeCountFor(s.slug);
                  return (
                    <label
                      key={s.slug}
                      className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={visibleSlugs.has(s.slug)}
                        onChange={() => toggleColumn(s.slug)}
                        className="w-3.5 h-3.5 rounded border-gray-300 text-primary-600 focus:ring-primary-300 cursor-pointer"
                      />
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                      <span className="flex-1 text-[12px] text-gray-700 truncate">{s.name}</span>
                      {count > 0 && (
                        <span className="text-[10.5px] font-semibold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                          {count}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
              <div className="flex items-center gap-3 px-3 py-2 border-t border-gray-100 bg-gray-50">
                <button onClick={showAll} className="text-[11px] text-primary-600 hover:underline">Show all</button>
                <button onClick={showWithNodes} className="text-[11px] text-primary-600 hover:underline">With nodes only</button>
              </div>
            </div>
          )}
        </div>

        {canManageStatuses && onManageStatuses && (
          <button
            onClick={onManageStatuses}
            className="flex items-center gap-1.5 h-7 px-2.5 border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors text-[11.5px] font-medium"
          >
            <Settings2 size={13} />
            <span>Create status</span>
          </button>
        )}
      </div>

      {/* Kanban columns */}
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="flex gap-3 px-4 py-4 flex-1 overflow-x-auto">
          {visibleStatuses.map(status => (
            <KanbanColumn
              key={status.slug}
              status={status}
              nodes={nodes.filter(n => n.status === status.slug)}
              canAdd={canAdd}
              onSelect={onSelect}
              onDelete={onDelete}
              onUpdate={onUpdate}
              onAddCard={onAddCard}
            />
          ))}
        </div>

        <DragOverlay dropAnimation={null}>
          {activeNode && (
            <KanbanCard node={activeNode} onSelect={() => {}} onDelete={() => {}} isOverlay />
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
