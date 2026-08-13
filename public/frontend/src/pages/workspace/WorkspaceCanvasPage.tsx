import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { GitBranch, LayoutGrid, List, GanttChartSquare, Search, Download, Layers, ChevronDown, FileInput, Lock, Unlock, ArrowLeft } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { nodesApi } from '../../api/nodes';
import { workspacesApi } from '../../api/workspaces';
import { canvasApi } from '../../api/canvas';
import { statusesApi } from '../../api/statuses';
import { useCanvasSocket } from '../../hooks/useCanvasSocket';
import { useCanvasShortcuts } from '../../hooks/useCanvasShortcuts';
import type { WorkspaceNode, CanvasPresenceUser, NodeType, NodePriority, Canvas, CanvasLabel, NodeStatusDef } from '../../types/canvas';
import type { WorkspaceTask, WorkspaceMembership } from '../../types';
import { CanvasView } from './canvas/CanvasView';
import { NodeDetailPanel } from './canvas/NodeDetailPanel';
import { CreateNodeModal } from './canvas/CreateNodeModal';
import { PresenceAvatars } from './canvas/PresenceAvatars';
import { KanbanView } from './canvas/kanban/KanbanView';
import { TableView } from './canvas/table/TableView';
import { GanttView } from './canvas/gantt/GanttView';
import { NodeSearchModal } from './canvas/NodeSearchModal';
import { TemplatesModal } from './canvas/TemplatesModal';
import { ImportTasksModal } from './canvas/ImportTasksModal';
import { CanvasFileBrowser } from './canvas/CanvasFileBrowser';
import { CanvasFilterBar } from './canvas/CanvasFilterBar';
import { StatusManagerModal } from './canvas/StatusManagerModal';
import { exportCSV, exportJSON } from './canvas/exportUtils';

interface Member { id: number; full_name: string; avatar?: string | null; }

export default function WorkspaceCanvasPage() {
  const { workspace, isOwner, isMentor, isMember } = useWorkspace();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const selectedCanvasId = searchParams.get('canvas') ? Number(searchParams.get('canvas')) : null;
  const view = (searchParams.get('view') as 'canvas' | 'kanban' | 'table' | 'gantt') || 'canvas';

  const setView = (v: 'canvas' | 'kanban' | 'table' | 'gantt') =>
    setSearchParams(prev => { const p = new URLSearchParams(prev); p.set('view', v); return p; });

  // Preserve node param across the canvas-switch reset
  const pendingNodeId = useRef(searchParams.get('node') ? Number(searchParams.get('node')) : null);

  const [nodes,            setNodes]            = useState<WorkspaceNode[]>([]);
  const [members,          setMembers]          = useState<Member[]>([]);
  const [tasks,            setTasks]            = useState<WorkspaceTask[]>([]);
  const [presence,         setPresence]         = useState<CanvasPresenceUser[]>([]);
  const [canvasDetails,    setCanvasDetails]    = useState<Canvas | null>(null);
  const [selectedNode,     setSelectedNode]     = useState<WorkspaceNode | null>(null);
  const [nodeOriginRect,   setNodeOriginRect]   = useState<DOMRect | null>(null);

  const selectNode = useCallback((node: WorkspaceNode | null, originRect?: DOMRect | null) => {
    setNodeOriginRect(originRect ?? null);
    setSelectedNode(node);
    setSearchParams(prev => {
      const p = new URLSearchParams(prev);
      if (node) p.set('node', String(node.id));
      else p.delete('node');
      return p;
    }, { replace: true });
  }, [setSearchParams]);
  const [createOpen,       setCreateOpen]       = useState(false);
  const [createPos,        setCreatePos]        = useState<{ x: number; y: number } | undefined>();
  const [createStatus,     setCreateStatus]     = useState<string | undefined>();
  const [createParentId,   setCreateParentId]   = useState<number | null>(null);
  const [createNodeType,   setCreateNodeType]   = useState<NodeType | undefined>();
  const [searchOpen,       setSearchOpen]       = useState(false);
  const [templatesOpen,    setTemplatesOpen]    = useState(false);
  const [importOpen,       setImportOpen]       = useState(false);
  const [exportOpen,       setExportOpen]       = useState(false);
  const [nodesLoading,     setNodesLoading]     = useState(false);
  const [workspaceLabels,  setWorkspaceLabels]  = useState<CanvasLabel[]>([]);
  const [filterMembers,    setFilterMembers]    = useState<number[]>([]);
  const [filterTypes,      setFilterTypes]      = useState<NodeType[]>([]);
  const [filterPriorities, setFilterPriorities] = useState<NodePriority[]>([]);
  const [filterLabels,     setFilterLabels]     = useState<number[]>([]);
  const [statuses,         setStatuses]         = useState<NodeStatusDef[]>([]);
  const [statusManagerOpen, setStatusManagerOpen] = useState(false);
  const exportRef          = useRef<HTMLDivElement>(null);
  const pendingAutoSelect  = useRef(false);

  const workspaceId = workspace?.id ?? 0;

  // Load workspace-level data once
  useEffect(() => {
    if (!workspaceId) return;
    Promise.all([
      workspacesApi.getMembers(workspaceId),
      workspacesApi.getTasks(workspaceId),
      canvasApi.listLabels(workspaceId),
    ]).then(([membersResp, fetchedTasks, labels]) => {
      const allMembers: Member[] = [];
      // Add mentor/owner using workspace-level data (already contains profile picture)
      if (workspace?.mentor_user_id) {
        allMembers.push({
          id: workspace.mentor_user_id,
          full_name: workspace.mentor_name || '',
          avatar: workspace.mentor_picture ?? null,
        });
      }
      (membersResp.approved ?? []).forEach((m: WorkspaceMembership) => {
        if (m.student?.user) {
          allMembers.push({
            id: m.student.user.id,
            full_name: `${m.student.user.first_name} ${m.student.user.last_name}`.trim() || m.student.user.username,
            avatar: m.student.profile_picture ?? null,
          });
        }
      });
      setMembers(allMembers);
      setTasks(fetchedTasks);
      setWorkspaceLabels(labels);
    }).catch(() => {});
  }, [workspaceId]);

  // Load workspace statuses
  useEffect(() => {
    if (!workspaceId) return;
    statusesApi.list(workspaceId).then(setStatuses).catch(() => {});
  }, [workspaceId]);

  // Reset nodes and selection when switching canvases
  useEffect(() => {
    setNodes([]);
    setSelectedNode(null);
    setSearchParams(prev => { const p = new URLSearchParams(prev); p.delete('node'); return p; }, { replace: true });
    setPresence([]);
    setCanvasDetails(null);
    if (selectedCanvasId) setNodesLoading(true);
  }, [selectedCanvasId]);

  // Fetch canvas details (permission_mode) when canvas changes
  useEffect(() => {
    if (!selectedCanvasId) return;
    canvasApi.getCanvas(selectedCanvasId).then(setCanvasDetails).catch(() => {});
  }, [selectedCanvasId]);

  // Auto-select node from URL param ?node=<id>
  useEffect(() => {
    const nodeId = pendingNodeId.current ?? (searchParams.get('node') ? Number(searchParams.get('node')) : null);
    if (!nodeId || nodes.length === 0) return;
    const found = nodes.find(n => n.id === nodeId);
    if (found) {
      setSelectedNode(found);
      pendingNodeId.current = null;
    }
  }, [searchParams, nodes]);

  useEffect(() => {
    if (!exportOpen) return;
    const handler = (e: MouseEvent) => {
      if (!exportRef.current?.contains(e.target as Node)) setExportOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [exportOpen]);

  // WebSocket callbacks
  const onInitialState = useCallback((serverNodes: WorkspaceNode[]) => {
    setNodes(serverNodes);
    setNodesLoading(false);
  }, []);

  const onNodeCreated = useCallback((node: WorkspaceNode) => {
    setNodes(prev => [...prev.filter(n => n.id !== node.id), node]);
    if (pendingAutoSelect.current && node.created_by?.id === user?.id) {
      pendingAutoSelect.current = false;
      selectNode(node);
    }
  }, [user?.id, selectNode]);

  const onNodeUpdated = useCallback((node: WorkspaceNode) => {
    setNodes(prev => prev.map(n => n.id === node.id ? node : n));
    setSelectedNode(prev => prev?.id === node.id ? node : prev);
  }, []);

  const onNodeDeleted = useCallback((nodeId: number) => {
    setNodes(prev => prev.filter(n => n.id !== nodeId));
    setSelectedNode(prev => prev?.id === nodeId ? null : prev);
    setSearchParams(prev => {
      const p = new URLSearchParams(prev);
      if (p.get('node') === String(nodeId)) p.delete('node');
      return p;
    }, { replace: true });
  }, [setSearchParams]);

  const { sendCreate, sendUpdate, sendDelete } = useCanvasSocket({
    canvasId: selectedCanvasId ?? 0,
    onInitialState,
    onNodeCreated,
    onNodeUpdated,
    onNodeDeleted,
    onPresence: setPresence,
  });

  const handleNodeMoved = useCallback((nodeId: number, x: number, y: number) => {
    sendUpdate(nodeId, { position_x: x, position_y: y } as Partial<WorkspaceNode>);
  }, [sendUpdate]);

  const handleEdgeConnect = useCallback((childId: number, parentId: number) => {
    sendUpdate(childId, { parent: parentId } as Partial<WorkspaceNode>);
  }, [sendUpdate]);

  const handleCreateChild = useCallback((parentId: number) => {
    setCreateParentId(parentId);
    setCreatePos(undefined);
    setCreateStatus(undefined);
    setCreateOpen(true);
  }, []);

  const handleCreateSubmit = useCallback((data: Partial<WorkspaceNode>) => {
    pendingAutoSelect.current = true;
    sendCreate(data);
    setCreateOpen(false);
    setCreatePos(undefined);
  }, [sendCreate]);

  const handleQuickCreate = useCallback(() => {
    if (!isMember || !selectedCanvasId) return;
    setCreatePos(undefined);
    setCreateStatus(undefined);
    setCreateParentId(null);
    setCreateOpen(true);
  }, [isMember, selectedCanvasId]);

  const handleUpdate = useCallback((changes: Partial<WorkspaceNode>) => {
    if (!selectedNode) return;
    sendUpdate(selectedNode.id, changes);
  }, [selectedNode, sendUpdate]);

  const handleDelete = useCallback(() => {
    if (!selectedNode) return;
    sendDelete(selectedNode.id);
  }, [selectedNode, sendDelete]);

  const handleDeleteById = useCallback((nodeId: number) => {
    sendDelete(nodeId);
  }, [sendDelete]);

  const handleUpdateById = useCallback((nodeId: number, changes: Partial<WorkspaceNode>) => {
    setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, ...changes } : n));
    sendUpdate(nodeId, changes);
  }, [sendUpdate]);

  const handleBulkDelete = useCallback((ids: number[]) => {
    ids.forEach(id => sendDelete(id));
  }, [sendDelete]);

  const filteredNodes = useMemo(() => {
    const hasFilters = filterMembers.length > 0 || filterTypes.length > 0 || filterPriorities.length > 0 || filterLabels.length > 0;
    if (!hasFilters) return nodes;
    return nodes.filter(node => {
      if (filterMembers.length > 0) {
        if (node.assignee && filterMembers.includes(node.assignee.id)) return true;
      }
      if (filterTypes.length > 0      && filterTypes.includes(node.node_type))                      return true;
      if (filterPriorities.length > 0 && filterPriorities.includes(node.priority))                  return true;
      if (filterLabels.length > 0     && node.labels.some(l => filterLabels.includes(l.id)))        return true;
      return false;
    });
  }, [nodes, filterMembers, filterTypes, filterPriorities, filterLabels]);

  const toggleFilter = <T,>(setter: React.Dispatch<React.SetStateAction<T[]>>, value: T) =>
    setter(prev => prev.includes(value) ? prev.filter(x => x !== value) : [...prev, value]);

  const handleImportTasks = useCallback((importedTasks: WorkspaceTask[], parentNodeId: number | null) => {
    importedTasks.forEach((t, i) => {
      sendCreate({
        title: t.title,
        description: t.description || '',
        due_date: t.due_date,
        node_type: 'task',
        parent: parentNodeId ?? null,
        linked_task: t.id as unknown as WorkspaceNode['linked_task'],
        position_x: (i % 4) * 260,
        position_y: Math.floor(i / 4) * 150,
      } as Partial<WorkspaceNode>);
    });
  }, [sendCreate]);

  const handleLinkTask = useCallback(async (taskId: number) => {
    if (!selectedNode) return;
    const updated = await nodesApi.linkTask(selectedNode.canvas, selectedNode.id, taskId);
    onNodeUpdated(updated);
  }, [selectedNode, onNodeUpdated]);

  const handleUnlinkTask = useCallback(async () => {
    if (!selectedNode) return;
    const updated = await nodesApi.unlinkTask(selectedNode.canvas, selectedNode.id);
    onNodeUpdated(updated);
  }, [selectedNode, onNodeUpdated]);

  const handleAddNodeLabel = useCallback(async (labelId: number) => {
    if (!selectedNode) return;
    const updated = await canvasApi.addNodeLabel(selectedNode.canvas, selectedNode.id, labelId).catch(() => null);
    if (updated) onNodeUpdated(updated);
  }, [selectedNode, onNodeUpdated]);

  const handleRemoveNodeLabel = useCallback(async (labelId: number) => {
    if (!selectedNode) return;
    const updated = await canvasApi.removeNodeLabel(selectedNode.canvas, selectedNode.id, labelId).catch(() => null);
    if (updated) onNodeUpdated(updated);
  }, [selectedNode, onNodeUpdated]);

  const handleCreateLabel = useCallback(async (name: string, color: string) => {
    if (!workspaceId || !selectedNode) return;
    const label = await canvasApi.createLabel(workspaceId, { name, color }).catch(() => null);
    if (label) {
      setWorkspaceLabels(prev => [...prev, label]);
      const updated = await canvasApi.addNodeLabel(selectedNode.canvas, selectedNode.id, label.id).catch(() => null);
      if (updated) onNodeUpdated(updated);
    }
  }, [workspaceId, selectedNode, onNodeUpdated]);

  const handleApplyTemplate = useCallback((partials: (Partial<WorkspaceNode> & { _templateIdx?: number; _templateParentIdx?: number | null })[]) => {
    const createdIds: Map<number, number> = new Map();
    const sendNext = (i: number) => {
      if (i >= partials.length) return;
      const p = partials[i];
      const parentTemplateIdx = p._templateParentIdx;
      const parentId = parentTemplateIdx != null ? createdIds.get(parentTemplateIdx) : undefined;
      const data: Partial<WorkspaceNode> = { ...p, parent: parentId ?? null };
      delete (data as Record<string, unknown>)._templateIdx;
      delete (data as Record<string, unknown>)._templateParentIdx;
      sendCreate(data);
      setTimeout(() => sendNext(i + 1), 80);
    };
    sendNext(0);
  }, [sendCreate]);

  useCanvasShortcuts({
    enabled: !createOpen && !searchOpen && !templatesOpen && !importOpen,
    onNew:            () => { if (isMember && selectedCanvasId) handleQuickCreate(); },
    onDeleteSelected: () => { if (selectedNode && (isOwner || selectedNode.created_by?.id === user?.id)) handleDelete(); },
    onEscape:         () => { selectNode(null); setExportOpen(false); },
    onSearch:         () => setSearchOpen(true),
  });

  if (!workspace) return null;

  const slug = workspace.slug ?? workspace.id;

  return (
    <div className="flex h-full" style={{ height: 'var(--shell-h)' }}>
      {selectedCanvasId === null ? (
        /* File browser — full-screen Finder-style */
        <CanvasFileBrowser
          workspaceId={workspaceId}
          onSelectCanvas={id => setSearchParams({ canvas: String(id) })}
          canEdit={isOwner || isMentor}
          canDelete={isOwner}
        />
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          <>
            {/* Toolbar */}
            <div className="overflow-x-auto scrollbar-none shrink-0 border-b border-gray-100 bg-white">
            <div className="flex items-center gap-3 px-4 py-0.5 min-w-max">
              {/* Back to projects */}
              <button
                onClick={() => navigate(-1)}
                title="Back to projects"
                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors shrink-0"
              >
                <ArrowLeft size={15} />
              </button>
              {/* Search + view toggles side by side */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSearchOpen(true)}
                  title="Search nodes (⌘K)"
                  className="flex items-center gap-2 h-7 px-2.5 border border-gray-300 rounded-md text-[12px] text-gray-400 hover:border-gray-400 bg-white transition-colors w-[200px] sm:w-[280px]"
                >
                  <Search size={13} className="shrink-0" />
                  <span className="flex-1 text-left">Search</span>
                  <kbd className="text-[9px] border border-gray-200 bg-gray-50 px-1 py-0.5 rounded font-mono">⌘K</kbd>
                </button>

                <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
                  {([['canvas', GitBranch, 'Canvas view'], ['kanban', LayoutGrid, 'Kanban view'], ['table', List, 'Table view'], ['gantt', GanttChartSquare, 'Gantt view']] as const).map(([id, Icon, title]) => (
                    <button
                      key={id}
                      onClick={() => setView(id)}
                      title={title}
                      className={['flex items-center justify-center w-7 h-7 rounded-md transition-colors',
                        view === id ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-400 hover:text-gray-600'].join(' ')}
                    >
                      <Icon size={13} />
                    </button>
                  ))}
                </div>

                {isMember && (
                  <button
                    onClick={handleQuickCreate}
                    className="flex items-center px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-[12.5px] font-semibold rounded-lg transition-colors shadow-sm"
                  >
                    Create
                  </button>
                )}
              </div>

              {/* Right: filters + other controls */}
              <div className="flex items-center gap-2">
                <CanvasFilterBar
                  members={members}
                  labels={workspaceLabels}
                  filterMembers={filterMembers}
                  filterTypes={filterTypes}
                  filterPriorities={filterPriorities}
                  filterLabels={filterLabels}
                  onToggleMember={id => toggleFilter(setFilterMembers, id)}
                  onToggleType={t => toggleFilter(setFilterTypes, t)}
                  onTogglePriority={p => toggleFilter(setFilterPriorities, p)}
                  onToggleLabel={id => toggleFilter(setFilterLabels, id)}
                  onClearAll={() => { setFilterMembers([]); setFilterTypes([]); setFilterPriorities([]); setFilterLabels([]); }}
                />

                {(isOwner || isMentor) && (
                  <button onClick={() => setTemplatesOpen(true)} title="Templates"
                    className="flex items-center justify-center w-7 h-7 border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-800 transition-colors">
                    <Layers size={13} />
                  </button>
                )}

                {(isOwner || isMentor) && selectedCanvasId && canvasDetails && (
                  <button
                    onClick={() => {
                      const next = canvasDetails.permission_mode === 'open' ? 'restricted' : 'open';
                      canvasApi.updateCanvas(selectedCanvasId, { permission_mode: next })
                        .then(updated => setCanvasDetails(updated))
                        .catch(() => {});
                    }}
                    title={canvasDetails.permission_mode === 'open' ? 'Canvas is Open — click to restrict' : 'Canvas is Restricted — click to open'}
                    className={['flex items-center gap-1.5 h-7 px-2.5 border rounded-lg text-[11px] font-medium transition-colors',
                      canvasDetails.permission_mode === 'open'
                        ? 'border-green-200 text-green-700 bg-green-50 hover:bg-green-100'
                        : 'border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100',
                    ].join(' ')}
                  >
                    {canvasDetails.permission_mode === 'open' ? <Unlock size={11} /> : <Lock size={11} />}
                    <span>{canvasDetails.permission_mode === 'open' ? 'Open' : 'Restricted'}</span>
                  </button>
                )}

                {(isOwner || isMentor) && tasks.length > 0 && (
                  <button onClick={() => setImportOpen(true)} title="Import tasks as nodes"
                    className="flex items-center justify-center w-7 h-7 border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-800 transition-colors">
                    <FileInput size={13} />
                  </button>
                )}

                <div className="relative" ref={exportRef}>
                  <button
                    onClick={() => setExportOpen(v => !v)}
                    title="Export"
                    className="flex items-center gap-0.5 h-7 px-2 border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-800 transition-colors"
                  >
                    <Download size={12} />
                    <ChevronDown size={10} />
                  </button>
                  {exportOpen && (
                    <div className="absolute right-0 top-8 bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[120px] z-30">
                      <button onClick={() => { exportCSV(nodes, `${slug}-nodes.csv`); setExportOpen(false); }}
                        className="w-full text-left px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50">
                        Export CSV
                      </button>
                      <button onClick={() => { exportJSON(nodes, `${slug}-nodes.json`); setExportOpen(false); }}
                        className="w-full text-left px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50">
                        Export JSON
                      </button>
                    </div>
                  )}
                </div>

              </div>
            </div>
            </div>

            {/* Canvas content */}
            <div className="flex-1 relative overflow-hidden">
              {nodesLoading ? (
                <div className="absolute inset-0 bg-white p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 max-w-2xl mx-auto pt-10">
                    {[1,2,3,4,5,6].map(i => (
                      <div key={i} className="space-y-2 p-3 border border-gray-100 rounded-xl">
                        <div className="skeleton-shimmer h-4 w-3/4 rounded" />
                        <div className="skeleton-shimmer h-3 w-full rounded" />
                        <div className="skeleton-shimmer h-3 w-1/2 rounded" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : nodes.length === 0 ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50">
                  <GitBranch size={32} className="text-gray-300 mb-3" />
                  <p className="text-[14px] font-semibold text-gray-400">No nodes yet</p>
                  {isMember && (
                    <div className="flex items-center gap-2 mt-3">
                      <button onClick={handleQuickCreate}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-[12.5px] font-semibold rounded-lg">
                        Create node
                      </button>
                      <button onClick={() => setTemplatesOpen(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 text-gray-600 hover:bg-gray-50 text-[12.5px] font-medium rounded-lg">
                        <Layers size={13} /> From template
                      </button>
                    </div>
                  )}
                </div>
              ) : view === 'kanban' ? (
                <KanbanView
                  nodes={filteredNodes}
                  statuses={statuses}
                  workspaceId={workspaceId}
                  canManageStatuses={isOwner || isMentor}
                  onManageStatuses={() => setStatusManagerOpen(true)}
                  canAdd={isMember}
                  onSelect={selectNode}
                />
              ) : view === 'table' ? (
                <TableView
                  nodes={filteredNodes}
                  statuses={statuses}
                  canEdit={isMember}
                  onSelect={selectNode}
                  onUpdate={handleUpdateById}
                  onBulkDelete={isOwner ? handleBulkDelete : undefined}
                />
              ) : view === 'gantt' ? (
                <GanttView
                  nodes={filteredNodes}
                  canEdit={isMember}
                  onSelect={selectNode}
                  onUpdate={handleUpdateById}
                />
              ) : (
                <CanvasView
                  nodes={filteredNodes}
                  canCreate={isMember}
                  canManage={isOwner || isMentor}
                  onNodeClick={selectNode}
                  onNodeMoved={handleNodeMoved}
                  onEdgeConnect={isMember ? handleEdgeConnect : undefined}
                  onPaneDoubleClick={(pos) => {
                    if (isMember) { setCreatePos(pos); setCreateStatus(undefined); setCreateNodeType(undefined); setCreateOpen(true); }
                  }}
                  onCreateAtPos={(pos, type) => {
                    if (isMember) { setCreatePos(pos); setCreateStatus(undefined); setCreateNodeType(type); setCreateOpen(true); }
                  }}
                  onOpenTemplates={() => setTemplatesOpen(true)}
                />
              )}

              {/* Detail panel */}
              {selectedNode && (() => {
                const effectivePerm = selectedNode.permission_override ?? canvasDetails?.permission_mode ?? 'restricted';
                const canEditFields = effectivePerm === 'open' || isOwner || isMentor
                  || selectedNode.created_by?.id === user?.id
                  || selectedNode.assignee?.id === user?.id;
                const canChangeStatus     = isMember;
                const canSetNodePerm      = isOwner || isMentor || selectedNode.created_by?.id === user?.id;
                return (
                  <NodeDetailPanel
                    node={selectedNode}
                    originRect={nodeOriginRect}
                    nodes={nodes}
                    workspaceId={workspaceId}
                    members={members}
                    tasks={tasks}
                    workspaceLabels={workspaceLabels}
                    statuses={statuses}
                    canEditFields={canEditFields}
                    canChangeStatus={canChangeStatus}
                    canDelete={isOwner || selectedNode.created_by?.id === user?.id}
                    canLinkTask={canEditFields}
                    canAddChild={canEditFields}
                    canSetNodePermission={canSetNodePerm}
                    canvasPermissionMode={canvasDetails?.permission_mode ?? 'restricted'}
                    onClose={() => selectNode(null)}
                    onUpdate={handleUpdate}
                    onDelete={handleDelete}
                    onLinkTask={handleLinkTask}
                    onUnlinkTask={handleUnlinkTask}
                    onAddLabel={handleAddNodeLabel}
                    onRemoveLabel={handleRemoveNodeLabel}
                    onCreateLabel={handleCreateLabel}
                    onSelectNode={selectNode}
                    onCreateChild={handleCreateChild}
                  />
                );
              })()}
            </div>
          </>
        </div>
      )}

      {/* Modals */}
      {createOpen && selectedCanvasId && (
        <CreateNodeModal
          nodes={nodes}
          members={members}
          statuses={statuses}
          defaultPosition={createPos}
          defaultStatus={createStatus}
          defaultParentId={createParentId}
          defaultType={createNodeType}
          onClose={() => { setCreateOpen(false); setCreatePos(undefined); setCreateStatus(undefined); setCreateParentId(null); setCreateNodeType(undefined); }}
          onSubmit={handleCreateSubmit}
        />
      )}
      {searchOpen && (
        <NodeSearchModal
          nodes={nodes}
          onSelect={(node) => selectNode(node)}
          onClose={() => setSearchOpen(false)}
        />
      )}
      {templatesOpen && (
        <TemplatesModal
          onClose={() => setTemplatesOpen(false)}
          onApply={handleApplyTemplate}
        />
      )}
      {importOpen && (
        <ImportTasksModal
          nodes={nodes}
          tasks={tasks}
          onClose={() => setImportOpen(false)}
          onImport={handleImportTasks}
        />
      )}
      {statusManagerOpen && (
        <StatusManagerModal
          workspaceId={workspaceId}
          statuses={statuses}
          onClose={() => setStatusManagerOpen(false)}
          onChanged={setStatuses}
        />
      )}
    </div>
  );
}
