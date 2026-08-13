import { X } from 'lucide-react';
import type { WorkspaceNode, NodeType, NodeStatus } from '../../../types/canvas';

interface TemplateNode { title: string; node_type: NodeType; status: NodeStatus; children?: TemplateNode[] }

const TEMPLATES: { id: string; label: string; description: string; tree: TemplateNode[] }[] = [
  {
    id: 'experiment',
    label: 'Experiment Protocol',
    description: 'A standard research experiment flow',
    tree: [
      { title: 'Experiment', node_type: 'experiment', status: 'todo', children: [
        { title: 'Hypothesis', node_type: 'note', status: 'todo' },
        { title: 'Methods', node_type: 'task', status: 'todo' },
        { title: 'Data Collection', node_type: 'task', status: 'todo' },
        { title: 'Analysis', node_type: 'task', status: 'todo' },
        { title: 'Report', node_type: 'deliverable', status: 'todo' },
      ]},
    ],
  },
  {
    id: 'publication',
    label: 'Publication Pipeline',
    description: 'Track a paper from draft to submission',
    tree: [
      { title: 'Publication', node_type: 'milestone', status: 'todo', children: [
        { title: 'Draft', node_type: 'task', status: 'todo' },
        { title: 'Internal Review', node_type: 'meeting', status: 'todo' },
        { title: 'Revision', node_type: 'task', status: 'todo' },
        { title: 'Submission', node_type: 'task', status: 'todo' },
        { title: 'Published', node_type: 'milestone', status: 'todo' },
      ]},
    ],
  },
  {
    id: 'onboarding',
    label: 'Onboarding Plan',
    description: 'Ramp up a new team member over 3 months',
    tree: [
      { title: 'Onboarding', node_type: 'milestone', status: 'todo', children: [
        { title: 'Week 1 – Orientation', node_type: 'task', status: 'todo' },
        { title: 'Week 2 – First Task', node_type: 'task', status: 'todo' },
        { title: 'Month 1 – Solo Work', node_type: 'task', status: 'todo' },
        { title: 'Month 3 – Review', node_type: 'meeting', status: 'todo' },
      ]},
    ],
  },
  {
    id: 'sprint',
    label: 'Sprint',
    description: 'Two-week sprint with planning and review',
    tree: [
      { title: 'Sprint', node_type: 'milestone', status: 'todo', children: [
        { title: 'Sprint Planning', node_type: 'meeting', status: 'todo' },
        { title: 'Development Tasks', node_type: 'task', status: 'todo' },
        { title: 'Mid-sprint Check-in', node_type: 'meeting', status: 'todo' },
        { title: 'Sprint Review', node_type: 'meeting', status: 'todo' },
        { title: 'Sprint Retrospective', node_type: 'meeting', status: 'todo' },
      ]},
    ],
  },
];

interface Props {
  onClose: () => void;
  onApply: (nodes: Partial<WorkspaceNode>[]) => void;
}

function flattenTemplate(
  tmplNodes: TemplateNode[],
  parentIdx: number | null,
  acc: { title: string; node_type: NodeType; status: NodeStatus; _parentIdx: number | null; _idx: number }[],
): void {
  tmplNodes.forEach(t => {
    const idx = acc.length;
    acc.push({ title: t.title, node_type: t.node_type, status: t.status, _parentIdx: parentIdx, _idx: idx });
    if (t.children?.length) flattenTemplate(t.children, idx, acc);
  });
}

export function TemplatesModal({ onClose, onApply }: Props) {
  const handleApply = (template: typeof TEMPLATES[number]) => {
    const flat: { title: string; node_type: NodeType; status: NodeStatus; _parentIdx: number | null; _idx: number }[] = [];
    flattenTemplate(template.tree, null, flat);
    // Convert to partial nodes with positional offsets; parent resolution happens in WorkspaceCanvasPage
    const partials: Partial<WorkspaceNode>[] = flat.map((n, i) => ({
      title: n.title,
      node_type: n.node_type,
      status: n.status,
      priority: 'medium' as const,
      position_x: 100 + (i % 3) * 250,
      position_y: 80 + Math.floor(i / 3) * 140,
      _templateIdx: i,
      _templateParentIdx: n._parentIdx,
    } as Partial<WorkspaceNode> & { _templateIdx: number; _templateParentIdx: number | null }));
    onApply(partials);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-[14px] font-semibold text-gray-900">Node Templates</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TEMPLATES.map(t => (
            <button
              key={t.id}
              onClick={() => handleApply(t)}
              className="text-left p-3.5 rounded-xl border border-gray-200 hover:border-primary-300 hover:bg-primary-50/40 transition-colors group"
            >
              <p className="text-[13px] font-semibold text-gray-900 group-hover:text-primary-700 mb-1">{t.label}</p>
              <p className="text-[11.5px] text-gray-500 leading-snug">{t.description}</p>
              <p className="mt-2 text-[10.5px] text-gray-400">
                {t.tree[0].children ? t.tree[0].children.length + 1 : 1} nodes
              </p>
            </button>
          ))}
        </div>

        <p className="px-5 pb-4 text-[11px] text-gray-400">
          Templates create a starter node tree you can then customise.
        </p>
      </div>
    </div>
  );
}
