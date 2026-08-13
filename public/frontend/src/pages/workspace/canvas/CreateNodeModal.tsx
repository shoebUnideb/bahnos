import { useState } from 'react';
import { X } from 'lucide-react';
import type { WorkspaceNode, NodePriority, NodeType, NodeStatusDef } from '../../../types/canvas';

interface Member { id: number; full_name: string; }

interface Props {
  nodes: WorkspaceNode[];
  members: Member[];
  statuses: NodeStatusDef[];
  defaultParentId?: number | null;
  defaultPosition?: { x: number; y: number };
  defaultStatus?: string;
  defaultType?: NodeType;
  onClose: () => void;
  onSubmit: (data: Partial<WorkspaceNode>) => void;
}

const inputCls = 'w-full h-9 px-3 text-[12.5px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-300 bg-white';
const selectCls = inputCls;
const labelCls = 'block text-[11.5px] font-medium text-gray-600 mb-1';

export function CreateNodeModal({ nodes, members, statuses, defaultParentId, defaultPosition, defaultStatus, defaultType, onClose, onSubmit }: Props) {
  const [title,    setTitle]    = useState('');
  const [type,     setType]     = useState<NodeType>(defaultType ?? 'task');
  const [status,   setStatus]   = useState<string>(defaultStatus ?? 'todo');
  const [priority, setPriority] = useState<NodePriority>('medium');
  const [assignee, setAssignee] = useState('');
  const [dueDate,  setDueDate]  = useState('');
  const [effort,   setEffort]   = useState('');
  const [parent,   setParent]   = useState<string>(defaultParentId != null ? String(defaultParentId) : '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit({
      title: title.trim(),
      node_type: type,
      status,
      priority,
      assignee: assignee ? { id: Number(assignee), full_name: '' } as WorkspaceNode['assignee'] : null,
      due_date: dueDate || null,
      effort_points: effort ? Number(effort) : null,
      parent: parent ? Number(parent) : null,
      position_x: defaultPosition?.x ?? 0,
      position_y: defaultPosition?.y ?? 0,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-[14px] font-semibold text-gray-900">New Node</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
          <div>
            <label className={labelCls}>Title *</label>
            <input
              autoFocus
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Node title…"
              className={inputCls}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Type</label>
              <select value={type} onChange={e => setType(e.target.value as NodeType)} className={selectCls}>
                <option value="task">Task</option>
                <option value="experiment">Experiment</option>
                <option value="milestone">Milestone</option>
                <option value="deliverable">Deliverable</option>
                <option value="meeting">Meeting</option>
                <option value="note">Note</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Priority</label>
              <select value={priority} onChange={e => setPriority(e.target.value as NodePriority)} className={selectCls}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Status</label>
              <select value={status} onChange={e => setStatus(e.target.value)} className={selectCls}>
                {statuses.length > 0
                  ? statuses.map(s => <option key={s.slug} value={s.slug}>{s.name}</option>)
                  : <option value={status}>{status}</option>
                }
              </select>
            </div>
            <div>
              <label className={labelCls}>Effort (points)</label>
              <select value={effort} onChange={e => setEffort(e.target.value)} className={selectCls}>
                <option value="">—</option>
                {[1,2,3,5,8,13,21].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Assignee</label>
              <select value={assignee} onChange={e => setAssignee(e.target.value)} className={selectCls}>
                <option value="">Unassigned</option>
                {members.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Due Date</label>
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div>
            <label className={labelCls}>Parent Node</label>
            <select value={parent} onChange={e => setParent(e.target.value)} className={selectCls}>
              <option value="">None (root)</option>
              {nodes.map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={onClose}
              className="px-4 py-2 text-[12.5px] text-gray-600 hover:bg-gray-50 rounded-lg border border-gray-200">
              Cancel
            </button>
            <button type="submit"
              className="px-4 py-2 text-[12.5px] font-semibold bg-primary-600 hover:bg-primary-700 text-white rounded-lg">
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
