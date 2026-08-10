import { useState, useMemo } from 'react';
import { Search, ChevronUp, ChevronDown, ChevronsUpDown, Trash2 } from 'lucide-react';
import type { WorkspaceNode, NodeType, NodePriority, NodeStatusDef } from '../../../../types/canvas';
import { TableRow } from './TableRow';

type SortKey =
  | 'title' | 'node_type' | 'status' | 'priority' | 'assignee' | 'due_date'
  | 'effort_points' | 'created_at' | 'time_estimate' | 'time_logged'
  | 'children_count' | 'updated_at' | 'created_by';

type SortDir = 'asc' | 'desc';

const PRIORITY_ORDER: Record<NodePriority, number> = { low: 0, medium: 1, high: 2, critical: 3 };

interface Props {
  nodes: WorkspaceNode[];
  statuses: NodeStatusDef[];
  canEdit: boolean;
  onSelect: (node: WorkspaceNode) => void;
  onUpdate: (nodeId: number, changes: Partial<WorkspaceNode>) => void;
  onBulkDelete?: (ids: number[]) => void;
}

export function TableView({ nodes, statuses, canEdit: _canEdit, onSelect, onUpdate, onBulkDelete }: Props) {
  const [search,   setSearch]   = useState('');
  const [status,   setStatus]   = useState('');
  const [type,     setType]     = useState<NodeType | ''>('');
  const [priority, setPriority] = useState<NodePriority | ''>('');
  const [sortKey,  setSortKey]  = useState<SortKey>('created_at');
  const [sortDir,  setSortDir]  = useState<SortDir>('desc');
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return nodes.filter(n => {
      if (q && !n.title.toLowerCase().includes(q)) return false;
      if (status   && n.status    !== status)   return false;
      if (type     && n.node_type !== type)     return false;
      if (priority && n.priority  !== priority) return false;
      return true;
    });
  }, [nodes, search, status, type, priority]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'title':          cmp = a.title.localeCompare(b.title); break;
        case 'node_type':      cmp = a.node_type.localeCompare(b.node_type); break;
        case 'status': {
          const aO = statuses.find(s => s.slug === a.status)?.order ?? 999;
          const bO = statuses.find(s => s.slug === b.status)?.order ?? 999;
          cmp = aO - bO; break;
        }
        case 'priority':       cmp = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]; break;
        case 'assignee':       cmp = (a.assignee?.full_name ?? '').localeCompare(b.assignee?.full_name ?? ''); break;
        case 'due_date':       cmp = (a.due_date ?? '').localeCompare(b.due_date ?? ''); break;
        case 'effort_points':  cmp = (a.effort_points ?? -1) - (b.effort_points ?? -1); break;
        case 'time_estimate':  cmp = (a.time_estimate ?? -1) - (b.time_estimate ?? -1); break;
        case 'time_logged':    cmp = a.time_logged - b.time_logged; break;
        case 'children_count': cmp = a.children_count - b.children_count; break;
        case 'updated_at':     cmp = a.updated_at.localeCompare(b.updated_at); break;
        case 'created_by':     cmp = (a.created_by?.full_name ?? '').localeCompare(b.created_by?.full_name ?? ''); break;
        case 'created_at':     cmp = a.created_at.localeCompare(b.created_at); break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir, statuses]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  const allChecked  = sorted.length > 0 && sorted.every(n => selected.has(n.id));
  const someChecked = !allChecked && sorted.some(n => selected.has(n.id));

  const toggleAll = () => {
    if (allChecked) {
      setSelected(prev => { const s = new Set(prev); sorted.forEach(n => s.delete(n.id)); return s; });
    } else {
      setSelected(prev => { const s = new Set(prev); sorted.forEach(n => s.add(n.id)); return s; });
    }
  };

  const toggleOne = (id: number, checked: boolean) =>
    setSelected(prev => { const s = new Set(prev); checked ? s.add(id) : s.delete(id); return s; });

  const handleBulkStatus = (s: string) => {
    selected.forEach(id => onUpdate(id, { status: s }));
    setSelected(new Set());
  };

  const handleBulkDelete = () => {
    if (!onBulkDelete) return;
    if (!confirm(`Delete ${selected.size} node${selected.size !== 1 ? 's' : ''}? This cannot be undone.`)) return;
    onBulkDelete([...selected]);
    setSelected(new Set());
  };

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <ChevronsUpDown size={10} className="text-gray-300 ml-0.5 shrink-0" />;
    return sortDir === 'asc'
      ? <ChevronUp   size={10} className="text-gray-500 ml-0.5 shrink-0" />
      : <ChevronDown size={10} className="text-gray-500 ml-0.5 shrink-0" />;
  };

  const th = (col: SortKey, label: string, extra = '') => (
    <th
      className={`border-r border-gray-100 py-2.5 px-3 text-left text-[11.5px] font-medium text-gray-400 cursor-pointer select-none whitespace-nowrap hover:text-gray-600 transition-colors ${extra}`}
      onClick={() => handleSort(col)}
    >
      <span className="flex items-center">{label}<SortIcon col={col} /></span>
    </th>
  );

  const thStatic = (label: string, extra = '') => (
    <th className={`border-r border-gray-100 py-2.5 px-3 text-left text-[11.5px] font-medium text-gray-400 whitespace-nowrap ${extra}`}>
      {label}
    </th>
  );

  const selectCls = 'h-8 pl-2.5 pr-7 text-[12px] border border-gray-200 rounded-lg bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-300 appearance-none cursor-pointer';

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Filter bar */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-100 bg-white shrink-0 flex-wrap">
        <div className="relative">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search nodes…"
            className="h-8 pl-7 pr-3 text-[12px] border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-300 w-44 text-gray-700 placeholder:text-gray-400" />
        </div>
        <div className="relative">
          <select value={status} onChange={e => setStatus(e.target.value)} className={selectCls}>
            <option value="">All statuses</option>
            {statuses.map(s => <option key={s.slug} value={s.slug}>{s.name}</option>)}
          </select>
          <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        </div>
        <div className="relative">
          <select value={type} onChange={e => setType(e.target.value as NodeType | '')} className={selectCls}>
            <option value="">All types</option>
            <option value="task">Task</option>
            <option value="experiment">Experiment</option>
            <option value="milestone">Milestone</option>
            <option value="deliverable">Deliverable</option>
            <option value="meeting">Meeting</option>
            <option value="note">Note</option>
          </select>
          <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        </div>
        <div className="relative">
          <select value={priority} onChange={e => setPriority(e.target.value as NodePriority | '')} className={selectCls}>
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
          <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        </div>
        <span className="ml-auto text-[11.5px] text-gray-400">{sorted.length} node{sorted.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Table — horizontally scrollable */}
      <div className="flex-1 overflow-auto">
        <table className="min-w-max border-collapse">
          <thead className="sticky top-0 bg-white z-10">
            <tr className="border-b-2 border-gray-200">
              {/* Checkbox */}
              <th className="border-r border-gray-100 py-2.5 pl-3 pr-2 w-8">
                <input type="checkbox" checked={allChecked}
                  ref={el => { if (el) el.indeterminate = someChecked; }}
                  onChange={toggleAll}
                  className="w-3.5 h-3.5 rounded border-gray-300 text-primary-600 focus:ring-primary-300 cursor-pointer" />
              </th>
              {/* # */}
              <th className="border-r border-gray-100 py-2.5 px-3 w-10 text-left text-[11.5px] font-medium text-gray-400 select-none">#</th>

              {th('title',          'Title',        'min-w-[220px]')}
              {th('node_type',      'Type',         'min-w-[100px]')}
              {th('status',         'Status',       'min-w-[110px]')}
              {th('priority',       'Priority',     'min-w-[90px]')}
              {th('assignee',       'Assignee',     'min-w-[140px]')}
              {th('due_date',       'Due date',     'min-w-[110px]')}
              {th('time_estimate',  'Time est.',    'min-w-[90px]')}
              {th('time_logged',    'Time logged',  'min-w-[100px]')}
              {th('effort_points',  'Effort',       'min-w-[80px]')}
              {thStatic(            'Labels',       'min-w-[140px]')}
              {th('children_count', 'Children',     'min-w-[80px]')}
              {thStatic(            'Checklist',    'min-w-[90px]')}
              {thStatic(            'Permission',   'min-w-[100px]')}
              {thStatic(            'Parent',       'min-w-[150px]')}
              {thStatic(            'Linked task',  'min-w-[150px]')}
              {th('created_by',     'Created by',   'min-w-[140px]')}
              {th('updated_at',     'Updated',      'min-w-[120px]')}
              {th('created_at',     'Created',      'min-w-[120px]')}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={20} className="py-16 text-center text-[13px] text-gray-400">
                  {nodes.length === 0 ? 'No nodes yet.' : 'No nodes match the current filters.'}
                </td>
              </tr>
            ) : sorted.map((node, i) => (
              <TableRow
                key={node.id}
                index={i + 1}
                node={node}
                allNodes={nodes}
                statuses={statuses}
                selected={selected.has(node.id)}
                onSelect={onSelect}
                onChecked={toggleOne}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="shrink-0 flex items-center gap-2 px-4 py-2.5 bg-gray-900 text-white text-[12px]">
          <span className="font-medium">{selected.size} selected</span>
          <span className="text-gray-500 mx-1">·</span>
          <span className="text-gray-400 text-[11px]">Set status:</span>
          {statuses.map(s => (
            <button key={s.slug} onClick={() => handleBulkStatus(s.slug)}
              className="px-2 py-0.5 rounded bg-gray-700 hover:bg-gray-600 text-[11px] transition-colors">
              {s.name}
            </button>
          ))}
          {onBulkDelete && (
            <button onClick={handleBulkDelete}
              className="ml-auto flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-[11px] transition-colors">
              <Trash2 size={11} /> Delete
            </button>
          )}
          <button onClick={() => setSelected(new Set())} className="text-gray-400 hover:text-white ml-1 text-[11px]">
            Clear
          </button>
        </div>
      )}
    </div>
  );
}
