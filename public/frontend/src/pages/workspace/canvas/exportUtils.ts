import type { WorkspaceNode } from '../../../types/canvas';

function buildPath(node: WorkspaceNode, all: WorkspaceNode[]): string {
  const parts: string[] = [node.title];
  let curr: WorkspaceNode | undefined = node;
  while (curr?.parent != null) {
    curr = all.find(n => n.id === curr!.parent);
    if (curr) parts.unshift(curr.title);
  }
  return parts.join(' > ');
}

export function exportCSV(nodes: WorkspaceNode[], filename = 'canvas-nodes.csv') {
  const headers = ['ID', 'Title', 'Path', 'Type', 'Status', 'Priority', 'Assignee', 'Due Date', 'Effort (pts)', 'Parent ID', 'Linked Task', 'Created At'];
  const rows = nodes.map(n => [
    n.id,
    `"${n.title.replace(/"/g, '""')}"`,
    `"${buildPath(n, nodes).replace(/"/g, '""')}"`,
    n.node_type,
    n.status,
    n.priority,
    n.assignee?.full_name ?? '',
    n.due_date ?? '',
    n.effort_points ?? '',
    n.parent ?? '',
    n.linked_task?.title ?? '',
    new Date(n.created_at).toISOString().slice(0, 10),
  ]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  download(csv, filename, 'text/csv');
}

export function exportJSON(nodes: WorkspaceNode[], filename = 'canvas-nodes.json') {
  const tree = buildTree(nodes);
  download(JSON.stringify(tree, null, 2), filename, 'application/json');
}

function buildTree(nodes: WorkspaceNode[]): object[] {
  const byId = new Map(nodes.map(n => [n.id, { ...n, children: [] as object[] }]));
  const roots: object[] = [];
  for (const n of byId.values()) {
    if (n.parent == null) roots.push(n);
    else byId.get(n.parent)?.children.push(n);
  }
  return roots;
}

function download(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
