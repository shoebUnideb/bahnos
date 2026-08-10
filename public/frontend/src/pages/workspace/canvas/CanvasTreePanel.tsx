import { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronRight, ChevronDown, Folder, FolderOpen, FileText, Plus, MoreHorizontal, Pencil, Trash2, FolderPlus, FilePlus } from 'lucide-react';
import { canvasApi } from '../../../api/canvas';
import type { Project, CanvasFolder, Canvas } from '../../../types/canvas';

interface Props {
  workspaceId: number;
  selectedCanvasId: number | null;
  onSelectCanvas: (canvasId: number) => void;
  canEdit: boolean;
  canDelete: boolean;
}

const PROJECT_COLORS: Record<string, string> = {
  gray:   'bg-gray-400',
  blue:   'bg-blue-500',
  green:  'bg-green-500',
  purple: 'bg-purple-500',
  red:    'bg-red-500',
  orange: 'bg-orange-500',
  yellow: 'bg-yellow-400',
};

type MenuTarget = { type: 'project'; id: number } | { type: 'folder'; id: number; projectId: number } | { type: 'canvas'; id: number };

interface InlineCreate {
  type: 'project' | 'folder' | 'canvas';
  projectId?: number;
  folderId?: number;
  parentFolderId?: number | null;
}

interface InlineRename {
  type: 'project' | 'folder' | 'canvas';
  id: number;
  projectId?: number;
  currentName: string;
}

export function CanvasTreePanel({ workspaceId, selectedCanvasId, onSelectCanvas, canEdit, canDelete }: Props) {
  const [projects,       setProjects]       = useState<Project[]>([]);
  const [expandedProjects, setExpandedProjects] = useState<Set<number>>(new Set());
  const [expandedFolders,  setExpandedFolders]  = useState<Set<number>>(new Set());
  const [menu,           setMenu]           = useState<MenuTarget | null>(null);
  const [menuPos,        setMenuPos]        = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [creating,       setCreating]       = useState<InlineCreate | null>(null);
  const [renaming,       setRenaming]       = useState<InlineRename | null>(null);
  const [inputVal,       setInputVal]       = useState('');
  const [loading,        setLoading]        = useState(true);
  const [pendingDelete,  setPendingDelete]  = useState<(MenuTarget & { label: string }) | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef  = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    canvasApi.listProjects(workspaceId)
      .then(setProjects)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [workspaceId]);

  useEffect(() => { load(); }, [load]);

  // Focus input when creating/renaming
  useEffect(() => {
    if ((creating || renaming) && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [creating, renaming]);

  // Close menu on outside click
  useEffect(() => {
    if (!menu) return;
    const handler = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menu]);

  const toggleProject = (id: number) =>
    setExpandedProjects(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });

  const toggleFolder = (id: number) =>
    setExpandedFolders(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });

  const openMenu = (e: React.MouseEvent, target: MenuTarget) => {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setMenuPos({ x: rect.right - 120, y: rect.bottom + 4 });
    setMenu(target);
  };

  const startCreate = (c: InlineCreate) => {
    setMenu(null);
    setInputVal('');
    setCreating(c);
    if (c.type === 'folder' && c.projectId !== undefined) {
      setExpandedProjects(prev => new Set([...prev, c.projectId!]));
    }
    if (c.type === 'canvas' && c.folderId !== undefined) {
      setExpandedFolders(prev => new Set([...prev, c.folderId!]));
    }
  };

  const startRename = (r: InlineRename) => {
    setMenu(null);
    setInputVal(r.currentName);
    setRenaming(r);
  };

  const cancelInput = () => { setCreating(null); setRenaming(null); setInputVal(''); };

  const commitCreate = async () => {
    const name = inputVal.trim();
    if (!name || !creating) { cancelInput(); return; }
    try {
      if (creating.type === 'project') {
        await canvasApi.createProject(workspaceId, { name });
      } else if (creating.type === 'folder' && creating.projectId !== undefined) {
        await canvasApi.createFolder(workspaceId, creating.projectId, {
          name,
          parent: creating.parentFolderId ?? null,
        });
      } else if (creating.type === 'canvas' && creating.projectId !== undefined && creating.folderId !== undefined) {
        await canvasApi.createCanvas(workspaceId, creating.projectId, creating.folderId, { name });
      }
      cancelInput();
      load();
    } catch { cancelInput(); }
  };

  const commitRename = async () => {
    const name = inputVal.trim();
    if (!name || !renaming) { cancelInput(); return; }
    try {
      if (renaming.type === 'project') {
        await canvasApi.updateProject(workspaceId, renaming.id, { name });
      } else if (renaming.type === 'folder' && renaming.projectId !== undefined) {
        await canvasApi.updateFolder(workspaceId, renaming.projectId, renaming.id, { name });
      } else if (renaming.type === 'canvas') {
        await canvasApi.updateCanvas(renaming.id, { name });
      }
      cancelInput();
      load();
    } catch { cancelInput(); }
  };

  const handleDelete = async (target: MenuTarget) => {
    setMenu(null);
    try {
      if (target.type === 'project') {
        await canvasApi.deleteProject(workspaceId, target.id);
      } else if (target.type === 'folder') {
        await canvasApi.deleteFolder(workspaceId, target.projectId, target.id);
      } else if (target.type === 'canvas') {
        await canvasApi.deleteCanvas(target.id);
      }
      load();
    } catch { /* ignore */ }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { creating ? commitCreate() : commitRename(); }
    if (e.key === 'Escape') cancelInput();
  };

  const renderFolders = (folders: CanvasFolder[], projectId: number, depth = 0) => {
    const indent = depth * 12 + 8;
    return folders.map(folder => {
      const isExpanded = expandedFolders.has(folder.id);
      const isRenamingThis = renaming?.type === 'folder' && renaming.id === folder.id;
      const isCreatingCanvasHere = creating?.type === 'canvas' && creating.folderId === folder.id;
      const isCreatingSubFolderHere = creating?.type === 'folder' && creating.parentFolderId === folder.id;

      return (
        <div key={folder.id}>
          <div
            className="group flex items-center h-7 hover:bg-gray-50 rounded-md cursor-pointer px-1 relative"
            style={{ paddingLeft: indent }}
            onClick={() => toggleFolder(folder.id)}
          >
            <span className="text-gray-400 mr-0.5">
              {isExpanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
            </span>
            {isExpanded
              ? <FolderOpen size={12} className="text-blue-400 mr-1.5 shrink-0" />
              : <Folder size={12} className="text-blue-400 mr-1.5 shrink-0" />}
            {isRenamingThis ? (
              <input
                ref={inputRef}
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={commitRename}
                className="flex-1 text-[12px] bg-white border border-primary-400 rounded px-1 outline-none"
                onClick={e => e.stopPropagation()}
              />
            ) : (
              <span className="flex-1 text-[12px] text-gray-700 truncate">{folder.name}</span>
            )}
            {canEdit && !isRenamingThis && (
              <button
                onClick={e => openMenu(e, { type: 'folder', id: folder.id, projectId })}
                className="opacity-0 group-hover:opacity-100 ml-auto p-0.5 rounded hover:bg-gray-200 text-gray-400"
              >
                <MoreHorizontal size={11} />
              </button>
            )}
          </div>
          {isExpanded && (
            <>
              {renderFolders(folder.children, projectId, depth + 1)}
              {folder.canvases.map(canvas => renderCanvas(canvas, projectId, folder.id, depth + 1))}
              {isCreatingSubFolderHere && renderInlineInput(indent + 12)}
              {isCreatingCanvasHere && renderInlineInput(indent + 12)}
            </>
          )}
        </div>
      );
    });
  };

  const renderCanvas = (canvas: Canvas, _projectId: number, _folderId: number, depth = 0) => {
    const indent = depth * 12 + 24;
    const isSelected = canvas.id === selectedCanvasId;
    const isRenamingThis = renaming?.type === 'canvas' && renaming.id === canvas.id;

    return (
      <div
        key={canvas.id}
        className={['group flex items-center h-7 rounded-md cursor-pointer px-1',
          isSelected ? 'bg-primary-50 text-primary-700' : 'hover:bg-gray-50 text-gray-600'].join(' ')}
        style={{ paddingLeft: indent }}
        onClick={() => onSelectCanvas(canvas.id)}
      >
        <FileText size={12} className={['mr-1.5 shrink-0', isSelected ? 'text-primary-500' : 'text-gray-400'].join(' ')} />
        {isRenamingThis ? (
          <input
            ref={inputRef}
            value={inputVal}
            onChange={e => setInputVal(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={commitRename}
            className="flex-1 text-[12px] bg-white border border-primary-400 rounded px-1 outline-none"
            onClick={e => e.stopPropagation()}
          />
        ) : (
          <span className="flex-1 text-[12px] truncate">{canvas.name}</span>
        )}
        {canEdit && !isRenamingThis && (
          <button
            onClick={e => openMenu(e, { type: 'canvas', id: canvas.id })}
            className="opacity-0 group-hover:opacity-100 ml-auto p-0.5 rounded hover:bg-gray-200 text-gray-400"
          >
            <MoreHorizontal size={11} />
          </button>
        )}
      </div>
    );
  };

  const renderInlineInput = (paddingLeft: number) => (
    <div className="flex items-center h-7 px-1" style={{ paddingLeft }}>
      <input
        ref={inputRef}
        value={inputVal}
        onChange={e => setInputVal(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={creating ? commitCreate : commitRename}
        placeholder={creating?.type === 'canvas' ? 'Canvas name…' : creating?.type === 'folder' ? 'Folder name…' : 'Project name…'}
        className="flex-1 text-[12px] bg-white border border-primary-400 rounded px-1.5 py-0.5 outline-none"
      />
    </div>
  );

  if (loading) {
    return (
      <div className="w-60 shrink-0 border-r border-gray-200 bg-white flex items-center justify-center">
        <span className="text-[12px] text-gray-400">Loading…</span>
      </div>
    );
  }

  return (
    <div className="w-60 shrink-0 border-r border-gray-200 bg-white flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 shrink-0">
        <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Projects</span>
        {canEdit && (
          <button
            onClick={() => startCreate({ type: 'project' })}
            title="New project"
            className="flex items-center justify-center w-5 h-5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700"
          >
            <Plus size={12} />
          </button>
        )}
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto py-1 px-1.5">
        {projects.length === 0 && !creating && (
          <div className="text-center py-8">
            <p className="text-[12px] text-gray-400">No projects yet</p>
            {canEdit && (
              <button
                onClick={() => startCreate({ type: 'project' })}
                className="mt-2 text-[11px] text-primary-600 hover:underline"
              >
                + Create first project
              </button>
            )}
          </div>
        )}

        {projects.map(project => {
          const isExpanded = expandedProjects.has(project.id);
          const isRenamingThis = renaming?.type === 'project' && renaming.id === project.id;
          const isCreatingFolderHere = creating?.type === 'folder' && creating.projectId === project.id && creating.parentFolderId == null;

          return (
            <div key={project.id}>
              <div
                className="group flex items-center h-7 hover:bg-gray-50 rounded-md cursor-pointer px-1"
                onClick={() => toggleProject(project.id)}
              >
                <span className="text-gray-400 mr-0.5">
                  {isExpanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                </span>
                <span className={['w-2 h-2 rounded-full mr-1.5 shrink-0', PROJECT_COLORS[project.color] ?? 'bg-gray-400'].join(' ')} />
                {isRenamingThis ? (
                  <input
                    ref={inputRef}
                    value={inputVal}
                    onChange={e => setInputVal(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onBlur={commitRename}
                    className="flex-1 text-[12.5px] font-medium bg-white border border-primary-400 rounded px-1 outline-none"
                    onClick={e => e.stopPropagation()}
                  />
                ) : (
                  <span className="flex-1 text-[12.5px] font-medium text-gray-800 truncate">{project.name}</span>
                )}
                {canEdit && !isRenamingThis && (
                  <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 ml-auto">
                    <button
                      onClick={e => { e.stopPropagation(); startCreate({ type: 'folder', projectId: project.id, parentFolderId: null }); setExpandedProjects(prev => new Set([...prev, project.id])); }}
                      className="p-0.5 rounded hover:bg-gray-200 text-gray-400"
                      title="New folder"
                    >
                      <FolderPlus size={11} />
                    </button>
                    <button
                      onClick={e => openMenu(e, { type: 'project', id: project.id })}
                      className="p-0.5 rounded hover:bg-gray-200 text-gray-400"
                    >
                      <MoreHorizontal size={11} />
                    </button>
                  </div>
                )}
              </div>

              {isExpanded && (
                <div>
                  {renderFolders(project.folders, project.id)}
                  {isCreatingFolderHere && renderInlineInput(20)}
                </div>
              )}
            </div>
          );
        })}

        {/* Inline input for new project at root level */}
        {creating?.type === 'project' && renderInlineInput(8)}
      </div>

      {/* Context menu */}
      {menu && (
        <div
          ref={menuRef}
          className="fixed bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[140px] z-50"
          style={{ top: menuPos.y, left: menuPos.x }}
        >
          {menu.type === 'project' && (
            <>
              <button
                onClick={() => {
                  const p = projects.find(x => x.id === menu.id);
                  if (p) startRename({ type: 'project', id: menu.id, currentName: p.name });
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50"
              >
                <Pencil size={11} /> Rename
              </button>
              <button
                onClick={() => startCreate({ type: 'folder', projectId: menu.id, parentFolderId: null })}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50"
              >
                <FolderPlus size={11} /> Add folder
              </button>
              <hr className="my-1 border-gray-100" />
              {canDelete && (
              <button
                onClick={() => {
                  const project = projects.find(p => p.id === menu.id);
                  setPendingDelete({ ...menu, label: project?.name ?? 'this project' });
                  setMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-red-600 hover:bg-red-50"
              >
                <Trash2 size={11} /> Delete
              </button>
              )}
            </>
          )}
          {menu.type === 'folder' && (
            <>
              <button
                onClick={() => {
                  const folder = findFolder(projects, menu.id);
                  if (folder) startRename({ type: 'folder', id: menu.id, projectId: menu.projectId, currentName: folder.name });
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50"
              >
                <Pencil size={11} /> Rename
              </button>
              <button
                onClick={() => { setExpandedFolders(prev => new Set([...prev, menu.id])); startCreate({ type: 'folder', projectId: menu.projectId, parentFolderId: menu.id }); }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50"
              >
                <FolderPlus size={11} /> Add subfolder
              </button>
              <button
                onClick={() => { setExpandedFolders(prev => new Set([...prev, menu.id])); startCreate({ type: 'canvas', projectId: menu.projectId, folderId: menu.id }); }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50"
              >
                <FilePlus size={11} /> Add canvas
              </button>
              <hr className="my-1 border-gray-100" />
              {canDelete && (
              <button
                onClick={() => {
                  const folder = findFolder(projects, menu.id);
                  setPendingDelete({ ...menu, label: folder?.name ?? 'this folder' });
                  setMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-red-600 hover:bg-red-50"
              >
                <Trash2 size={11} /> Delete
              </button>
              )}
            </>
          )}
          {menu.type === 'canvas' && (
            <>
              <button
                onClick={() => {
                  const canvas = findCanvas(projects, menu.id);
                  if (canvas) startRename({ type: 'canvas', id: menu.id, currentName: canvas.name });
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50"
              >
                <Pencil size={11} /> Rename
              </button>
              <hr className="my-1 border-gray-100" />
              {canDelete && (
              <button
                onClick={() => {
                  const canvas = findCanvas(projects, menu.id);
                  setPendingDelete({ ...menu, label: canvas?.name ?? 'this canvas' });
                  setMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-red-600 hover:bg-red-50"
              >
                <Trash2 size={11} /> Delete
              </button>
              )}
            </>
          )}
        </div>
      )}

      {/* ── Delete confirmation dialog ── */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-[15px] font-semibold text-gray-900 mb-1.5">
              Delete {pendingDelete.type}?
            </h3>
            <p className="text-[13px] text-gray-500 mb-5">
              <span className="font-medium text-gray-800">"{pendingDelete.label}"</span> and all its contents will be permanently deleted. This cannot be undone.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => { handleDelete(pendingDelete); setPendingDelete(null); }}
                className="px-4 py-2 text-[12.5px] font-semibold bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function findFolder(projects: Project[], folderId: number): CanvasFolder | null {
  for (const p of projects) {
    const found = searchFolders(p.folders, folderId);
    if (found) return found;
  }
  return null;
}

function searchFolders(folders: CanvasFolder[], id: number): CanvasFolder | null {
  for (const f of folders) {
    if (f.id === id) return f;
    const found = searchFolders(f.children, id);
    if (found) return found;
  }
  return null;
}

function findCanvas(projects: Project[], canvasId: number): Canvas | null {
  for (const p of projects) {
    const found = searchCanvases(p.folders, canvasId);
    if (found) return found;
  }
  return null;
}

function searchCanvases(folders: CanvasFolder[], id: number): Canvas | null {
  for (const f of folders) {
    for (const c of f.canvases) {
      if (c.id === id) return c;
    }
    const found = searchCanvases(f.children, id);
    if (found) return found;
  }
  return null;
}
