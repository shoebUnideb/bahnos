import { useState, useMemo, useRef, useEffect } from 'react';
import { Search } from 'lucide-react';
import type { WorkspaceNode } from '../../../types/canvas';

interface Props {
  nodes: WorkspaceNode[];
  onSelect: (node: WorkspaceNode) => void;
  onClose: () => void;
}

function getBreadcrumb(node: WorkspaceNode, all: WorkspaceNode[]): string {
  const parts: string[] = [];
  let curr: WorkspaceNode | undefined = node;
  while (curr?.parent != null) {
    curr = all.find(n => n.id === curr!.parent);
    if (curr) parts.unshift(curr.title);
  }
  return parts.join(' › ');
}

const TYPE_COLOR: Record<string, string> = {
  experiment: 'text-purple-600', milestone: 'text-amber-600', deliverable: 'text-blue-600',
  meeting: 'text-green-600', note: 'text-gray-500', task: 'text-indigo-600',
};
const STATUS_DOT: Record<string, string> = {
  todo: 'bg-gray-300', in_progress: 'bg-blue-400', blocked: 'bg-amber-400', done: 'bg-green-400',
};

export function NodeSearchModal({ nodes, onSelect, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const results = useMemo(() => {
    if (!query.trim()) return nodes.slice(0, 12);
    const q = query.toLowerCase();
    return nodes
      .filter(n => n.title.toLowerCase().includes(q) || n.description.toLowerCase().includes(q))
      .slice(0, 12);
  }, [nodes, query]);

  useEffect(() => { setCursor(0); }, [query]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setCursor(c => Math.min(c + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor(c => Math.max(c - 1, 0)); }
    else if (e.key === 'Enter' && results[cursor]) { onSelect(results[cursor]); onClose(); }
    else if (e.key === 'Escape') { onClose(); }
  };

  useEffect(() => {
    const el = listRef.current?.children[cursor] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center pt-[15vh]" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
          <Search size={15} className="text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Search nodes…"
            className="flex-1 text-[14px] text-gray-900 outline-none placeholder-gray-400"
          />
          <kbd className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded font-mono">Esc</kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-72 overflow-y-auto py-1">
          {results.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-gray-400">No nodes found</p>
          ) : results.map((node, i) => {
            const bc = getBreadcrumb(node, nodes);
            return (
              <button
                key={node.id}
                onClick={() => { onSelect(node); onClose(); }}
                className={['w-full text-left px-4 py-2.5 flex items-center gap-3 transition-colors',
                  i === cursor ? 'bg-primary-50' : 'hover:bg-gray-50'].join(' ')}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[node.status] ?? 'bg-gray-300'}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[13px] font-medium text-gray-900 truncate">{node.title}</span>
                    <span className={`text-[10.5px] font-medium capitalize shrink-0 ${TYPE_COLOR[node.node_type] ?? 'text-gray-500'}`}>
                      {node.node_type}
                    </span>
                  </div>
                  {bc && <p className="text-[10.5px] text-gray-400 truncate">{bc}</p>}
                </div>
                {node.due_date && (
                  <span className="text-[10.5px] text-gray-400 shrink-0">
                    {new Date(node.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!query && (
          <p className="px-4 py-2 text-[10.5px] text-gray-400 border-t border-gray-100">
            {nodes.length} node{nodes.length !== 1 ? 's' : ''} total · Type to filter
          </p>
        )}
      </div>
    </div>
  );
}
