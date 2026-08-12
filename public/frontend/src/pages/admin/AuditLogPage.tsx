import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { adminApi } from '../../api/admin';
import { relativeTime } from '../../utils/time';
import type { AuditLogEntry } from '../../api/admin';

const PAGE_SIZE = 20;

function actionColor(action: string): string {
  if (action.startsWith('delete') || action.startsWith('remove')) return 'text-red-600';
  if (action.startsWith('suspend') || action.startsWith('hide'))   return 'text-amber-600';
  if (action.startsWith('unsuspend') || action.startsWith('approve') || action.startsWith('unhide')) return 'text-green-700';
  if (action.startsWith('pin') || action.startsWith('unpin') || action.startsWith('edit')) return 'text-gray-700';
  return 'text-gray-500';
}

function actionLabel(action: string): string {
  return action.replace(/_/g, ' ');
}

function targetLabel(entry: AuditLogEntry): string {
  const detail = entry.detail as Record<string, unknown>;
  const name = detail.title ?? detail.name ?? detail.username ?? null;
  const base = `${entry.target_type}${entry.target_id ? ` #${entry.target_id}` : ''}`;
  return name ? `${base} — "${name}"` : base;
}

export default function AuditLogPage() {
  const { data, loading } = useApi(() => adminApi.auditLog());
  const entries: AuditLogEntry[] = data ?? [];

  const [search, setSearch]   = useState('');
  const [typeFilter, setType] = useState('');
  const [page, setPage]       = useState(1);

  const actionTypes = useMemo(() => {
    const s = new Set(entries.map(e => e.action));
    return [...s].sort();
  }, [entries]);

  const filtered = useMemo(() => entries.filter(e => {
    if (typeFilter && e.action !== typeFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const hit = e.actor_name.toLowerCase().includes(q)
        || e.action.toLowerCase().includes(q)
        || e.target_type.toLowerCase().includes(q)
        || JSON.stringify(e.detail).toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  }), [entries, typeFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const clearFilters = () => { setSearch(''); setType(''); setPage(1); };
  const hasFilters   = search !== '' || typeFilter !== '';

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-[16px] font-bold text-gray-900">Audit Log</h2>
          <p className="text-[12px] text-gray-400 mt-0.5">{filtered.length} entries</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search actor, action, target…"
            className="w-full px-3 py-1.5 text-[12px] border border-gray-200 rounded-sm focus:outline-none focus:ring-1 focus:ring-gray-400 bg-white"
          />
          {search && (
            <button onClick={() => { setSearch(''); setPage(1); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X size={12} />
            </button>
          )}
        </div>
        <select
          value={typeFilter}
          onChange={e => { setType(e.target.value); setPage(1); }}
          className="px-2.5 py-1.5 text-[12px] border border-gray-200 rounded-sm focus:outline-none focus:ring-1 focus:ring-gray-400 bg-white text-gray-600"
        >
          <option value="">All actions</option>
          {actionTypes.map(a => (
            <option key={a} value={a}>{actionLabel(a)}</option>
          ))}
        </select>
        {hasFilters && (
          <button onClick={clearFilters}
            className="flex items-center gap-1 px-2 py-1.5 text-[11.5px] text-gray-500 hover:text-gray-700 border border-gray-200 rounded-sm">
            <X size={11} /> Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="border border-gray-200 rounded-sm overflow-hidden overflow-x-auto">
        <table className="min-w-full min-w-[560px] text-[12.5px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="text-left px-4 py-2.5 font-semibold text-gray-500 w-[180px]">Actor</th>
              <th className="text-left px-4 py-2.5 font-semibold text-gray-500 w-[160px]">Action</th>
              <th className="text-left px-4 py-2.5 font-semibold text-gray-500">Target</th>
              <th className="text-left px-4 py-2.5 font-semibold text-gray-500 w-[120px]">Time</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(8)].map((_, i) => (
                <tr key={i} className="border-b border-gray-100">
                  <td className="px-4 py-2.5"><div className="h-3 bg-gray-100 rounded w-24 animate-pulse" /></td>
                  <td className="px-4 py-2.5"><div className="h-3 bg-gray-100 rounded w-20 animate-pulse" /></td>
                  <td className="px-4 py-2.5"><div className="h-3 bg-gray-100 rounded w-36 animate-pulse" /></td>
                  <td className="px-4 py-2.5"><div className="h-3 bg-gray-100 rounded w-16 animate-pulse" /></td>
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-[12.5px] text-gray-400">
                  {hasFilters ? 'No entries match your filters.' : 'No admin actions recorded yet.'}
                </td>
              </tr>
            ) : (
              paginated.map((entry, idx) => (
                <tr key={entry.id}
                  className={`border-b border-gray-100 last:border-0 ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'}`}>
                  <td className="px-4 py-2.5 text-gray-800 font-medium truncate max-w-[180px]">
                    {entry.actor_name}
                  </td>
                  <td className={`px-4 py-2.5 font-medium ${actionColor(entry.action)}`}>
                    {actionLabel(entry.action)}
                  </td>
                  <td className="px-4 py-2.5 text-gray-500 truncate max-w-[280px]">
                    {targetLabel(entry)}
                  </td>
                  <td className="px-4 py-2.5 text-gray-400 whitespace-nowrap" title={new Date(entry.created_at).toLocaleString()}>
                    {relativeTime(entry.created_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between mt-3 px-1">
          <span className="text-[11.5px] text-gray-400 tabular-nums">
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="p-1.5 border border-gray-200 rounded-sm text-gray-400 hover:text-gray-700 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronLeft size={13} />
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              const p = totalPages <= 5 ? i + 1 : page <= 3 ? i + 1 : page >= totalPages - 2 ? totalPages - 4 + i : page - 2 + i;
              return (
                <button key={p} onClick={() => setPage(p)}
                  className={`w-7 h-7 text-[12px] border rounded-sm transition-colors ${p === page ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                  {p}
                </button>
              );
            })}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="p-1.5 border border-gray-200 rounded-sm text-gray-400 hover:text-gray-700 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
