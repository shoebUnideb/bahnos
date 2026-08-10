import { useState, useMemo } from 'react';
import { X, Search, Download } from 'lucide-react';
import type { WorkspaceNode } from '../../../types/canvas';
import type { WorkspaceTask } from '../../../types';

interface Props {
  nodes: WorkspaceNode[];
  tasks: WorkspaceTask[];
  onClose: () => void;
  onImport: (tasks: WorkspaceTask[], parentNodeId: number | null) => void;
}

const STATUS_DOT: Record<string, string> = {
  draft:     'bg-gray-300',
  published: 'bg-green-500',
  archived:  'bg-red-300',
};

export function ImportTasksModal({ nodes, tasks, onClose, onImport }: Props) {
  const [search,   setSearch]   = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [parentId, setParentId] = useState<number | ''>('');

  const linkedTaskIds = useMemo(
    () => new Set(nodes.filter(n => n.linked_task).map(n => n.linked_task!.id)),
    [nodes],
  );

  const unlinkedTasks = useMemo(
    () => tasks.filter(t => !linkedTaskIds.has(t.id)),
    [tasks, linkedTaskIds],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return q ? unlinkedTasks.filter(t => t.title.toLowerCase().includes(q)) : unlinkedTasks;
  }, [unlinkedTasks, search]);

  const allChecked  = filtered.length > 0 && filtered.every(t => selected.has(t.id));
  const someChecked = !allChecked && filtered.some(t => selected.has(t.id));

  const toggleAll = () => {
    if (allChecked) {
      setSelected(prev => { const s = new Set(prev); filtered.forEach(t => s.delete(t.id)); return s; });
    } else {
      setSelected(prev => { const s = new Set(prev); filtered.forEach(t => s.add(t.id)); return s; });
    }
  };

  const toggleOne = (id: number) =>
    setSelected(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });

  const handleImport = () => {
    const toImport = tasks.filter(t => selected.has(t.id));
    if (!toImport.length) return;
    onImport(toImport, parentId ? Number(parentId) : null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <Download size={16} className="text-primary-600" />
            <h2 className="text-[14px] font-bold text-gray-900">Import Tasks as Nodes</h2>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden flex flex-col px-5 py-4 gap-3">
          {/* Search */}
          <div className="relative shrink-0">
            <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tasks…"
              className="w-full h-9 pl-8 pr-3 text-[12.5px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-300"
            />
          </div>

          {/* Parent node picker */}
          <div className="shrink-0">
            <label className="block text-[11px] font-medium text-gray-500 mb-1 uppercase tracking-wide">
              Parent node (optional)
            </label>
            <select
              value={parentId}
              onChange={e => setParentId(e.target.value === '' ? '' : Number(e.target.value) as unknown as number | '')}
              className="w-full h-8 px-2.5 text-[12px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-300 bg-white text-gray-700"
            >
              <option value="">Root (no parent)</option>
              {nodes.map(n => (
                <option key={n.id} value={n.id}>{n.title}</option>
              ))}
            </select>
          </div>

          {/* Task list */}
          {unlinkedTasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <p className="text-[13px] font-semibold text-gray-400">All tasks already linked</p>
              <p className="text-[12px] text-gray-400 mt-1">Every task in this workspace is already connected to a canvas node.</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto border border-gray-200 rounded-xl">
              {/* Select all */}
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-gray-100 bg-gray-50 rounded-t-xl">
                <input
                  type="checkbox"
                  checked={allChecked}
                  ref={el => { if (el) el.indeterminate = someChecked; }}
                  onChange={toggleAll}
                  className="w-3.5 h-3.5 rounded border-gray-300 text-primary-600 focus:ring-primary-300 cursor-pointer"
                />
                <span className="text-[11.5px] text-gray-500 font-medium">
                  {filtered.length} task{filtered.length !== 1 ? 's' : ''} available
                  {selected.size > 0 && ` · ${selected.size} selected`}
                </span>
              </div>
              {filtered.length === 0 ? (
                <p className="px-4 py-6 text-center text-[12px] text-gray-400">No tasks match your search.</p>
              ) : (
                filtered.map(t => (
                  <label
                    key={t.id}
                    className={[
                      'flex items-center gap-3 px-3.5 py-3 cursor-pointer hover:bg-gray-50 border-b border-gray-100 last:border-0 transition-colors',
                      selected.has(t.id) ? 'bg-primary-50/40' : '',
                    ].join(' ')}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(t.id)}
                      onChange={() => toggleOne(t.id)}
                      className="w-3.5 h-3.5 rounded border-gray-300 text-primary-600 focus:ring-primary-300 cursor-pointer shrink-0"
                    />
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[t.status] ?? 'bg-gray-300'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] font-medium text-gray-800 truncate">{t.title}</p>
                      {t.due_date && (
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Due {new Date(t.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                      )}
                    </div>
                    <span className="text-[10.5px] text-gray-400 capitalize shrink-0">{t.task_type}</span>
                  </label>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-t border-gray-100">
          <span className="text-[12px] text-gray-400">
            {selected.size === 0 ? 'Select tasks to import' : `${selected.size} task${selected.size !== 1 ? 's' : ''} will become nodes`}
          </span>
          <div className="flex items-center gap-2">
            <button onClick={onClose}
              className="px-4 py-2 text-[12.5px] text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={selected.size === 0}
              className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white text-[12.5px] font-semibold rounded-lg transition-colors"
            >
              <Download size={12} /> Import {selected.size > 0 ? selected.size : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
