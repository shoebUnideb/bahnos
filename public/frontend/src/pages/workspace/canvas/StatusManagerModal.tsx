import { useState, useRef, useEffect } from 'react';
import { X, Plus, Trash2, ChevronUp, ChevronDown, Check } from 'lucide-react';
import type { NodeStatusDef } from '../../../types/canvas';
import { statusesApi } from '../../../api/statuses';

const CATEGORY_OPTS = [
  { value: 'todo',        label: 'To Do'       },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done',        label: 'Done'        },
];

const PRESET_COLORS = [
  '#6B7280', '#3B82F6', '#2563EB', '#7C3AED',
  '#EF4444', '#F59E0B', '#10B981', '#EC4899',
];

interface Props {
  workspaceId: number;
  statuses: NodeStatusDef[];
  onClose: () => void;
  onChanged: (statuses: NodeStatusDef[]) => void;
}

interface EditingRow {
  id: number | 'new';
  name: string;
  color: string;
  category: string;
}

export function StatusManagerModal({ workspaceId, statuses, onClose, onChanged }: Props) {
  const [list,    setList]    = useState<NodeStatusDef[]>(statuses);
  const [editing, setEditing] = useState<EditingRow | null>(null);
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState('');
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const [colorOpen, setColorOpen] = useState(false);

  useEffect(() => {
    if (!colorOpen) return;
    const handler = (e: MouseEvent) => {
      if (!colorPickerRef.current?.contains(e.target as Node)) setColorOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [colorOpen]);

  const startEdit = (s: NodeStatusDef) => {
    setEditing({ id: s.id, name: s.name, color: s.color, category: s.category });
    setColorOpen(false);
    setError('');
  };

  const startNew = () => {
    setEditing({ id: 'new', name: '', color: '#6B7280', category: 'todo' });
    setColorOpen(false);
    setError('');
  };

  const cancelEdit = () => { setEditing(null); setError(''); };

  const saveEdit = async () => {
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) { setError('Name is required'); return; }
    setSaving(true);
    setError('');
    try {
      if (editing.id === 'new') {
        const created = await statusesApi.create(workspaceId, {
          name,
          color: editing.color,
          category: editing.category,
        });
        const next = [...list, created];
        setList(next);
        onChanged(next);
      } else {
        const updated = await statusesApi.update(workspaceId, editing.id as number, {
          name,
          color: editing.color,
          category: editing.category as NodeStatusDef['category'],
        });
        const next = list.map(s => s.id === updated.id ? updated : s);
        setList(next);
        onChanged(next);
      }
      setEditing(null);
    } catch {
      setError('Failed to save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: NodeStatusDef) => {
    if (s.is_default) return;
    if (!confirm(`Delete status "${s.name}"? Any nodes with this status will keep the slug.`)) return;
    try {
      await statusesApi.delete(workspaceId, s.id);
      const next = list.filter(x => x.id !== s.id);
      setList(next);
      onChanged(next);
    } catch {
      setError('Failed to delete.');
    }
  };

  const moveUp = async (idx: number) => {
    if (idx === 0) return;
    const a = list[idx], b = list[idx - 1];
    try {
      await Promise.all([
        statusesApi.update(workspaceId, a.id, { order: b.order }),
        statusesApi.update(workspaceId, b.id, { order: a.order }),
      ]);
      const next = [...list];
      next[idx] = { ...a, order: b.order };
      next[idx - 1] = { ...b, order: a.order };
      next.sort((x, y) => x.order - y.order);
      setList(next);
      onChanged(next);
    } catch {
      setError('Failed to reorder.');
    }
  };

  const moveDown = async (idx: number) => {
    if (idx >= list.length - 1) return;
    await moveUp(idx + 1);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-lg"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
          <h2 className="text-[14px] font-semibold text-gray-900">Manage Statuses</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={15} /></button>
        </div>

        {/* Status list */}
        <div className="overflow-y-auto" style={{ maxHeight: '60vh' }}>
          {list.map((s, idx) => (
            <div key={s.id} className="flex items-center gap-3 px-5 py-2.5 border-b border-gray-50 group hover:bg-gray-50">
              {/* Color dot */}
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: s.color }} />

              {/* Name + category */}
              <div className="flex-1 min-w-0">
                <span className="text-[13px] font-medium text-gray-800">{s.name}</span>
                <span className="ml-2 text-[10.5px] text-gray-400 capitalize">{s.category.replace('_', ' ')}</span>
                {s.is_default && (
                  <span className="ml-2 text-[10px] text-gray-400 border border-gray-200 rounded px-1">default</span>
                )}
              </div>

              {/* Reorder */}
              <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => moveUp(idx)} className="text-gray-300 hover:text-gray-600" disabled={idx === 0}>
                  <ChevronUp size={11} />
                </button>
                <button onClick={() => moveDown(idx)} className="text-gray-300 hover:text-gray-600" disabled={idx === list.length - 1}>
                  <ChevronDown size={11} />
                </button>
              </div>

              {/* Edit */}
              <button
                onClick={() => startEdit(s)}
                className="opacity-0 group-hover:opacity-100 text-[11px] text-gray-400 hover:text-gray-700 transition-opacity px-1.5 py-0.5 rounded hover:bg-gray-100"
              >
                Edit
              </button>

              {/* Delete */}
              <button
                onClick={() => handleDelete(s)}
                disabled={s.is_default}
                title={s.is_default ? 'Default statuses cannot be deleted' : 'Delete'}
                className={[
                  'opacity-0 group-hover:opacity-100 transition-opacity',
                  s.is_default ? 'text-gray-200 cursor-not-allowed' : 'text-gray-300 hover:text-red-400',
                ].join(' ')}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>

        {/* Edit / New form */}
        {editing && (
          <div className="px-5 py-4 border-t border-gray-100 bg-gray-50">
            <p className="text-[11.5px] font-semibold text-gray-500 uppercase tracking-wide mb-3">
              {editing.id === 'new' ? 'New Status' : 'Edit Status'}
            </p>

            <div className="flex items-center gap-3">
              {/* Color picker */}
              <div className="relative" ref={colorPickerRef}>
                <button
                  onClick={() => setColorOpen(v => !v)}
                  className="w-7 h-7 rounded-full border-2 border-white ring-1 ring-gray-300 shrink-0 transition-transform hover:scale-110"
                  style={{ backgroundColor: editing.color }}
                />
                {colorOpen && (
                  <div className="absolute left-0 top-9 bg-white border border-gray-200 rounded-xl shadow-lg p-2.5 z-30 w-[168px]">
                    <div className="grid grid-cols-4 gap-1.5 mb-2">
                      {PRESET_COLORS.map(c => (
                        <button
                          key={c}
                          onClick={() => { setEditing(e => e && { ...e, color: c }); setColorOpen(false); }}
                          className="w-7 h-7 rounded-full ring-2 ring-offset-1 transition-transform hover:scale-110"
                          style={{ backgroundColor: c, ringColor: editing.color === c ? c : 'transparent' }}
                        >
                          {editing.color === c && <Check size={11} className="text-white mx-auto" />}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={editing.color}
                      onChange={e => setEditing(ed => ed && { ...ed, color: e.target.value })}
                      placeholder="#hex"
                      className="w-full text-[11px] border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-300 font-mono"
                    />
                  </div>
                )}
              </div>

              {/* Name */}
              <input
                autoFocus
                value={editing.name}
                onChange={e => setEditing(ed => ed && { ...ed, name: e.target.value })}
                onKeyDown={e => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') cancelEdit(); }}
                placeholder="Status name…"
                className="flex-1 h-8 px-3 text-[12.5px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-300 bg-white"
              />

              {/* Category */}
              <select
                value={editing.category}
                onChange={e => setEditing(ed => ed && { ...ed, category: e.target.value })}
                className="h-8 px-2 text-[12px] border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-300"
              >
                {CATEGORY_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            {error && <p className="text-[11.5px] text-red-500 mt-2">{error}</p>}

            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={saveEdit}
                disabled={saving}
                className="px-3 py-1.5 text-[12px] font-semibold bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-lg transition-colors"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
              <button
                onClick={cancelEdit}
                className="px-3 py-1.5 text-[12px] text-gray-500 hover:text-gray-800 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        {!editing && (
          <div className="px-5 py-3 border-t border-gray-100">
            <button
              onClick={startNew}
              className="flex items-center gap-1.5 text-[12.5px] text-primary-600 hover:text-primary-800 font-medium transition-colors"
            >
              <Plus size={13} />
              Add status
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
