import { useState, useEffect, useCallback, useRef, useId } from 'react';
import { useSearchParams, useNavigationType } from 'react-router-dom';
import {
  MoreHorizontal,
  Pencil, Trash2, FolderPlus, FilePlus, ChevronRight, Lock, ShieldCheck,
} from 'lucide-react';
import { canvasApi } from '../../../api/canvas';
import type { Project, CanvasFolder, CanvasVisibility } from '../../../types/canvas';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import CanvasPermissionsModal from '../../../components/workspace/CanvasPermissionsModal';

// ── macOS-style folder icon ───────────────────────────────────────────────────

const FOLDER_PALETTES: Record<string, [string, string, string]> = {
  gray:   ['#c4e4f8', '#79bde8', '#3f8fca'],   // same as default — macOS blue
  blue:   ['#bfdbfe', '#60a5fa', '#2563eb'],
  green:  ['#bbf7d0', '#4ade80', '#16a34a'],
  purple: ['#e9d5ff', '#c084fc', '#7c3aed'],
  red:    ['#fecaca', '#f87171', '#dc2626'],
  orange: ['#fed7aa', '#fb923c', '#ea580c'],
  yellow: ['#fef08a', '#facc15', '#a16207'],
};
const DEFAULT_PALETTE: [string, string, string] = ['#c4e4f8', '#79bde8', '#3f8fca'];

// Wider folder silhouette (viewBox 64×44): tab on top-left, body wider
const FOLDER_PATH = 'M60 43L4 43Q1 43 1 40L1 7Q1 1 6 1L20 1Q24 1 24 6Q24 13 29 13L60 13Q63 13 63 17L63 40Q63 43 60 43Z';

// size = rendered width; height is derived from the 64:44 aspect ratio
function FolderIcon({ colorKey, size = 72 }: { colorKey?: string; size?: number }) {
  const uid = useId().replace(/[^a-z0-9]/gi, '');
  const [c0, c1, c2] = FOLDER_PALETTES[colorKey ?? ''] ?? DEFAULT_PALETTE;
  const gId = `fg${uid}`, hId = `fh${uid}`, cId = `fc${uid}`;
  const h = Math.round(size * 44 / 64);

  return (
    <svg width={size} height={h} viewBox="0 0 64 44" fill="none">
      <defs>
        <linearGradient id={gId} x1="32" y1="0" x2="32" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor={c0} />
          <stop offset="45%"  stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
        <linearGradient id={hId} x1="32" y1="13" x2="32" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor="white" stopOpacity="0.3" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <clipPath id={cId}><path d={FOLDER_PATH} /></clipPath>
      </defs>
      <path fill={`url(#${gId})`} d={FOLDER_PATH} />
      <rect x="0" y="13" width="64" height="16" fill={`url(#${hId})`} clipPath={`url(#${cId})`} />
    </svg>
  );
}

// ── Document icon for canvases ────────────────────────────────────────────────

function CanvasDocIcon({ size = 56 }: { size?: number }) {
  const h = Math.round(size * 68 / 56);
  const ink = '#4a154b';
  return (
    <svg width={size} height={h} viewBox="0 0 56 68" fill="none">
      <path
        d="M6 2 L36 2 L54 20 L54 62 Q54 66 50 66 L6 66 Q2 66 2 62 L2 6 Q2 2 6 2 Z"
        fill="white" stroke={ink} strokeWidth="2.8" strokeLinejoin="round"
      />
      <path d="M36 2 L54 20 L36 20 Z" fill={ink} />
      <line x1="11" y1="31" x2="45" y2="31" stroke={ink} strokeWidth="2.8" strokeLinecap="round"/>
      <line x1="11" y1="39" x2="45" y2="39" stroke={ink} strokeWidth="2.8" strokeLinecap="round"/>
      <line x1="11" y1="47" x2="45" y2="47" stroke={ink} strokeWidth="2.8" strokeLinecap="round"/>
      <line x1="11" y1="55" x2="34" y2="55" stroke={ink} strokeWidth="2.8" strokeLinecap="round"/>
    </svg>
  );
}


interface Props {
  workspaceId: number;
  onSelectCanvas: (canvasId: number) => void;
  canEdit: boolean;
  canDelete: boolean;
}

type PathEntry =
  | { kind: 'root' }
  | { kind: 'project'; id: number; name: string; color: string }
  | { kind: 'folder';  id: number; name: string; projectId: number; projectName: string; projectColor: string };

type MenuTarget =
  | { type: 'project'; id: number; name: string }
  | { type: 'folder';  id: number; name: string; projectId: number }
  | { type: 'canvas';  id: number; name: string };

type PermissionsTarget =
  | { type: 'project'; id: number; name: string; visibility: CanvasVisibility; write_access: CanvasVisibility; visibility_member_ids: number[]; write_member_ids: number[] }
  | { type: 'folder';  id: number; name: string; projectId: number; visibility: CanvasVisibility; write_access: CanvasVisibility; visibility_member_ids: number[]; write_member_ids: number[] }
  | { type: 'canvas';  id: number; name: string; visibility: CanvasVisibility; write_access: CanvasVisibility; visibility_member_ids: number[]; write_member_ids: number[] };

interface DisplayItem {
  key: string;
  type: 'project' | 'folder' | 'canvas';
  id: number;
  name: string;
  colorKey?: string;
  subtitle: string;
  isRestricted: boolean;
  onOpen: () => void;
  menuTarget: MenuTarget;
  permissionsTarget: PermissionsTarget;
}

function findFolder(folders: CanvasFolder[], id: number): CanvasFolder | null {
  for (const f of folders) {
    if (f.id === id) return f;
    const found = findFolder(f.children, id);
    if (found) return found;
  }
  return null;
}

type PermUpdate = { visibility: CanvasVisibility; write_access: CanvasVisibility; visibility_member_ids: number[]; write_member_ids: number[] };

function updateFolderPerms(folders: CanvasFolder[], target: PermissionsTarget, upd: PermUpdate): CanvasFolder[] {
  return folders.map(f => {
    const updatedCanvases = f.canvases.map(c =>
      target.type === 'canvas' && c.id === target.id ? { ...c, ...upd } : c
    );
    const updatedFolder: CanvasFolder = target.type === 'folder' && f.id === target.id
      ? { ...f, canvases: updatedCanvases, ...upd }
      : { ...f, canvases: updatedCanvases, children: updateFolderPerms(f.children, target, upd) };
    return updatedFolder;
  });
}

function countItems(f: CanvasFolder) {
  return f.children.length + f.canvases.length;
}

export function CanvasFileBrowser({ workspaceId, onSelectCanvas, canEdit, canDelete }: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navType = useNavigationType();

  const [projects,  setProjects]  = useState<Project[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [path,        setPath]        = useState<PathEntry[]>([{ kind: 'root' }]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const pathRef = useRef(path);
  pathRef.current = path;

  // Create modal
  const [createCtx,  setCreateCtx]  = useState<{
    type: 'project' | 'folder' | 'canvas';
    projectId?: number;
    parentFolderId?: number | null;
    folderId?: number;
  } | null>(null);
  const [createName, setCreateName] = useState('');
  const createRef = useRef<HTMLInputElement>(null);

  // Rename modal
  const [renameTarget, setRenameTarget] = useState<MenuTarget | null>(null);
  const [renameName,   setRenameName]   = useState('');
  const renameRef = useRef<HTMLInputElement>(null);

  // Delete confirmation
  const [pendingDelete, setPendingDelete] = useState<MenuTarget | null>(null);

  // Permissions modal
  const [permissionsTarget, setPermissionsTarget] = useState<PermissionsTarget | null>(null);

  // Context menu
  const [menu,    setMenu]    = useState<{ target: MenuTarget; x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Background context menu (right-click on empty area)
  const [bgMenu,    setBgMenu]    = useState<{ x: number; y: number } | null>(null);
  const bgMenuRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    canvasApi.listProjects(workspaceId)
      .then(setProjects)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [workspaceId]);

  useEffect(() => { load(); }, [load]);

  // Restore path from URL on initial load and browser back/forward (POP)
  useEffect(() => {
    if (projects.length === 0) return;
    if (navType !== 'POP') return; // only restore on page load or browser back/forward
    const projectId = searchParams.get('project') ? Number(searchParams.get('project')) : null;
    const folderId  = searchParams.get('folder')  ? Number(searchParams.get('folder'))  : null;
    if (!projectId) { setPath([{ kind: 'root' }]); return; }
    const project = projects.find(p => p.id === projectId);
    if (!project) { setPath([{ kind: 'root' }]); return; }
    if (!folderId) {
      setPath([{ kind: 'root' }, { kind: 'project', id: project.id, name: project.name, color: project.color }]);
      return;
    }
    const folder = findFolder(project.folders, folderId);
    if (!folder) {
      setPath([{ kind: 'root' }, { kind: 'project', id: project.id, name: project.name, color: project.color }]);
      return;
    }
    setPath([
      { kind: 'root' },
      { kind: 'project', id: project.id, name: project.name, color: project.color },
      { kind: 'folder', id: folder.id, name: folder.name, projectId: project.id, projectName: project.name, projectColor: project.color },
    ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, searchParams, navType]);

  useEffect(() => {
    if (createCtx && createRef.current) createRef.current.focus();
  }, [createCtx]);

  useEffect(() => {
    if (renameTarget && renameRef.current) {
      renameRef.current.focus();
      renameRef.current.select();
    }
  }, [renameTarget]);

  useEffect(() => {
    if (!menu) return;
    const handler = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menu]);

  useEffect(() => {
    if (!bgMenu) return;
    const handler = (e: MouseEvent) => {
      if (!bgMenuRef.current?.contains(e.target as Node)) setBgMenu(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [bgMenu]);

  // ── Navigation ────────────────────────────────────────────────────────

  const current = path[path.length - 1];

  const syncUrl = (entry: PathEntry) => {
    if (entry.kind === 'root') setSearchParams({});
    else if (entry.kind === 'project') setSearchParams({ project: String(entry.id) });
    else if (entry.kind === 'folder') setSearchParams({ project: String(entry.projectId), folder: String(entry.id) });
  };

  const goTo = (entry: PathEntry) => {
    setPath(prev => [...prev, entry]);
    setSelectedKey(null);
    syncUrl(entry);
  };

  const goBack = () => {
    const newPath = pathRef.current.length > 1 ? pathRef.current.slice(0, -1) : pathRef.current;
    setPath(newPath);
    setSelectedKey(null);
    syncUrl(newPath[newPath.length - 1]);
  };

  const goToIndex = (index: number) => {
    const newPath = pathRef.current.slice(0, index + 1);
    setPath(newPath);
    setSelectedKey(null);
    syncUrl(newPath[newPath.length - 1]);
  };

  // ── Derived items ─────────────────────────────────────────────────────

  const getItems = (): DisplayItem[] => {
    if (current.kind === 'root') {
      return projects.map(p => ({
        key:      `project-${p.id}`,
        type:     'project' as const,
        id:       p.id,
        name:     p.name,
        colorKey: p.color,
        subtitle: `${p.folders.length} folder${p.folders.length !== 1 ? 's' : ''}`,
        isRestricted: p.visibility !== 'everyone' || p.write_access !== 'everyone',
        onOpen:   () => goTo({ kind: 'project', id: p.id, name: p.name, color: p.color }),
        menuTarget: { type: 'project', id: p.id, name: p.name },
        permissionsTarget: { type: 'project', id: p.id, name: p.name, visibility: p.visibility, write_access: p.write_access, visibility_member_ids: p.visibility_member_ids, write_member_ids: p.write_member_ids },
      }));
    }

    if (current.kind === 'project') {
      const project = projects.find(p => p.id === current.id);
      if (!project) return [];
      return project.folders.map(f => ({
        key:      `folder-${f.id}`,
        type:     'folder' as const,
        id:       f.id,
        name:     f.name,
        subtitle: `${countItems(f)} item${countItems(f) !== 1 ? 's' : ''}`,
        isRestricted: f.visibility !== 'everyone' || f.write_access !== 'everyone',
        onOpen:   () => goTo({ kind: 'folder', id: f.id, name: f.name, projectId: current.id, projectName: current.name, projectColor: current.color }),
        menuTarget: { type: 'folder', id: f.id, name: f.name, projectId: current.id },
        permissionsTarget: { type: 'folder', id: f.id, name: f.name, projectId: current.id, visibility: f.visibility, write_access: f.write_access, visibility_member_ids: f.visibility_member_ids, write_member_ids: f.write_member_ids },
      }));
    }

    if (current.kind === 'folder') {
      const project = projects.find(p => p.id === current.projectId);
      if (!project) return [];
      const folder = findFolder(project.folders, current.id);
      if (!folder) return [];

      const folderItems: DisplayItem[] = folder.children.map(f => ({
        key:      `folder-${f.id}`,
        type:     'folder' as const,
        id:       f.id,
        name:     f.name,
        subtitle:  `${countItems(f)} item${countItems(f) !== 1 ? 's' : ''}`,
        isRestricted: f.visibility !== 'everyone' || f.write_access !== 'everyone',
        onOpen:    () => goTo({ kind: 'folder', id: f.id, name: f.name, projectId: current.projectId, projectName: current.projectName, projectColor: current.projectColor }),
        menuTarget: { type: 'folder', id: f.id, name: f.name, projectId: current.projectId },
        permissionsTarget: { type: 'folder', id: f.id, name: f.name, projectId: current.projectId, visibility: f.visibility, write_access: f.write_access, visibility_member_ids: f.visibility_member_ids, write_member_ids: f.write_member_ids },
      }));

      const canvasItems: DisplayItem[] = folder.canvases.map(c => ({
        key:      `canvas-${c.id}`,
        type:     'canvas' as const,
        id:       c.id,
        name:     c.name,
        subtitle: 'Canvas',
        isRestricted: c.visibility !== 'everyone' || c.write_access !== 'everyone',
        onOpen:   () => onSelectCanvas(c.id),
        menuTarget: { type: 'canvas', id: c.id, name: c.name },
        permissionsTarget: { type: 'canvas', id: c.id, name: c.name, visibility: c.visibility, write_access: c.write_access, visibility_member_ids: c.visibility_member_ids, write_member_ids: c.write_member_ids },
      }));

      return [...folderItems, ...canvasItems];
    }

    return [];
  };

  // ── Context menu ──────────────────────────────────────────────────────

  const openMenu = (e: React.MouseEvent, target: MenuTarget) => {
    e.preventDefault();
    e.stopPropagation();
    const x = Math.min(e.clientX, window.innerWidth - 170);
    const y = Math.min(e.clientY, window.innerHeight - 220);
    setMenu({ target, x, y });
    setBgMenu(null);
  };

  // ── CRUD ──────────────────────────────────────────────────────────────

  const handleCreate = async () => {
    const name = createName.trim();
    if (!name || !createCtx) return;
    try {
      if (createCtx.type === 'project') {
        await canvasApi.createProject(workspaceId, { name });
      } else if (createCtx.type === 'folder' && createCtx.projectId !== undefined) {
        await canvasApi.createFolder(workspaceId, createCtx.projectId, { name, parent: createCtx.parentFolderId ?? null });
      } else if (createCtx.type === 'canvas' && createCtx.projectId !== undefined && createCtx.folderId !== undefined) {
        await canvasApi.createCanvas(workspaceId, createCtx.projectId, createCtx.folderId, { name });
      }
      setCreateCtx(null);
      setCreateName('');
      load();
    } catch { setCreateCtx(null); setCreateName(''); }
  };

  const handleRename = async () => {
    const name = renameName.trim();
    if (!name || !renameTarget) return;
    try {
      if (renameTarget.type === 'project') {
        await canvasApi.updateProject(workspaceId, renameTarget.id, { name } as Parameters<typeof canvasApi.updateProject>[2]);
      } else if (renameTarget.type === 'folder') {
        await canvasApi.updateFolder(workspaceId, renameTarget.projectId, renameTarget.id, { name } as Parameters<typeof canvasApi.updateFolder>[3]);
      } else if (renameTarget.type === 'canvas') {
        await canvasApi.updateCanvas(renameTarget.id, { name } as Parameters<typeof canvasApi.updateCanvas>[1]);
      }
      setRenameTarget(null);
      setRenameName('');
      load();
    } catch { setRenameTarget(null); setRenameName(''); }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      if (pendingDelete.type === 'project') {
        await canvasApi.deleteProject(workspaceId, pendingDelete.id);
        // If we're inside this project, navigate back to root
        if (path.some(e => e.kind === 'project' && e.id === pendingDelete.id)) {
          setPath([{ kind: 'root' }]);
        }
      } else if (pendingDelete.type === 'folder') {
        await canvasApi.deleteFolder(workspaceId, pendingDelete.projectId, pendingDelete.id);
        // If we're inside this folder, navigate back to project
        if (path.some(e => e.kind === 'folder' && e.id === pendingDelete.id)) {
          const pidx = path.findIndex(e => e.kind === 'project');
          setPath(pidx >= 0 ? path.slice(0, pidx + 1) : [{ kind: 'root' }]);
        }
      } else {
        await canvasApi.deleteCanvas(pendingDelete.id);
      }
      setPendingDelete(null);
      load();
    } catch { setPendingDelete(null); }
  };

  // ── New button (context-aware) ────────────────────────────────────────

  const renderNewButton = () => {
    return null;
  };

  // ── Empty states ──────────────────────────────────────────────────────

  const renderEmpty = () => {
    if (current.kind === 'root') {
      return (
        <div className="flex flex-col items-center justify-center py-24">
          <div className="mb-4 opacity-40"><FolderIcon size={72} /></div>
          <p className="text-[15px] font-semibold text-gray-400 mb-1">No projects yet</p>
          <p className="text-[12.5px] text-gray-400 mb-4">Create a project to organise your canvases</p>
          {canEdit && (
            <button
              onClick={() => { setCreateName(''); setCreateCtx({ type: 'project' }); }}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold rounded-lg transition-colors"
            >
              Create first project
            </button>
          )}
        </div>
      );
    }
    if (current.kind === 'project') {
      return (
        <div className="flex flex-col items-center justify-center py-24">
          <div className="mb-4 opacity-40"><FolderIcon size={72} /></div>
          <p className="text-[15px] font-semibold text-gray-400 mb-1">No folders yet</p>
          <p className="text-[12.5px] text-gray-400 mb-4">Add folders to organise your canvases</p>
          {canEdit && (
            <button
              onClick={() => { setCreateName(''); setCreateCtx({ type: 'folder', projectId: current.id, parentFolderId: null }); }}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold rounded-lg transition-colors"
            >
              Create first folder
            </button>
          )}
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="mb-3 opacity-30"><CanvasDocIcon size={52} /></div>
        <p className="text-[15px] font-semibold text-gray-400 mb-1">Empty folder</p>
        <p className="text-[12.5px] text-gray-400 mb-4">Add a canvas or subfolder to get started</p>
        {canEdit && (
          <div className="flex gap-2">
            <button
              onClick={() => { setCreateName(''); setCreateCtx({ type: 'folder', projectId: (current as { projectId: number }).projectId, parentFolderId: current.id }); }}
              className="px-4 py-2 border border-gray-200 text-gray-700 hover:bg-gray-50 text-[13px] font-medium rounded-lg transition-colors"
            >
              New Folder
            </button>
            <button
              onClick={() => { setCreateName(''); setCreateCtx({ type: 'canvas', projectId: (current as { projectId: number }).projectId, folderId: current.id }); }}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold rounded-lg transition-colors"
            >
              New Canvas
            </button>
          </div>
        )}
      </div>
    );
  };

  // ── Item renderers ────────────────────────────────────────────────────

  const items = loading ? [] : getItems();

  const renderGridItem = (item: DisplayItem) => {
    const isSelected = selectedKey === item.key;
    return (
      <button
        key={item.key}
        data-item="true"
        className={[
          'group relative flex flex-col items-center p-1.5 pt-2 rounded-xl cursor-pointer transition-colors text-left',
          isSelected ? 'bg-blue-50 ring-1 ring-blue-200' : 'hover:bg-gray-50',
        ].join(' ')}
        onClick={() => setSelectedKey(item.key)}
        onDoubleClick={item.onOpen}
        onContextMenu={e => openMenu(e, item.menuTarget)}
      >
        <div className="mb-2">
          {item.type === 'canvas'
            ? <CanvasDocIcon size={56} />
            : <FolderIcon colorKey={item.colorKey} size={72} />}
        </div>
        <span className="text-[12px] font-medium text-gray-700 text-center leading-tight line-clamp-2 w-full px-1">
          {item.name}
        </span>
        <span className="text-[10.5px] text-gray-400 mt-0.5">{item.subtitle}</span>
        {canEdit && (
          <div
            role="button"
            tabIndex={-1}
            onClick={e => { e.stopPropagation(); openMenu(e, item.menuTarget); }}
            className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-gray-200 text-gray-400 transition-opacity"
          >
            <MoreHorizontal size={12} />
          </div>
        )}
        {item.isRestricted && (
          <div className="absolute top-1 left-1">
            <Lock size={10} className="text-amber-500" />
          </div>
        )}
      </button>
    );
  };

  const renderListItem = (item: DisplayItem) => {
    const isSelected = selectedKey === item.key;
    return (
      <button
        key={item.key}
        className={[
          'group w-full flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer transition-colors text-left',
          isSelected ? 'bg-blue-50 ring-1 ring-blue-200' : 'hover:bg-gray-50',
        ].join(' ')}
        onClick={() => setSelectedKey(item.key)}
        onDoubleClick={item.onOpen}
      >
        <div className="w-9 h-9 flex items-center justify-center shrink-0">
          {item.type === 'canvas'
            ? <CanvasDocIcon size={28} />
            : <FolderIcon colorKey={item.colorKey} size={36} />}
        </div>
        <span className="flex-1 text-[13px] font-medium text-gray-800 truncate">{item.name}</span>
        <span className="text-[11.5px] text-gray-400 mr-2 opacity-0 group-hover:opacity-100 transition-opacity">{item.subtitle}</span>
        {canEdit && (
          <div
            role="button"
            tabIndex={-1}
            onClick={e => { e.stopPropagation(); openMenu(e, item.menuTarget); }}
            className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-gray-200 text-gray-400 transition-opacity shrink-0"
          >
            <MoreHorizontal size={13} />
          </div>
        )}
      </button>
    );
  };

  // ── Render ────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex-1 flex flex-col overflow-hidden bg-white">
        {/* Toolbar skeleton */}
        <div className="flex items-center justify-between px-6 py-1.5 border-b border-gray-100 shrink-0 gap-4">
          <div className="skeleton-shimmer h-4 w-24 rounded" />
          <div className="skeleton-shimmer h-7 w-28 rounded-lg" />
        </div>
        {/* Grid skeleton */}
        <div className="flex-1 p-6">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-4">
            {[1,2,3,4,5,6,7,8].map(i => (
              <div key={i} className="flex flex-col items-center gap-2 p-3">
                <div className="skeleton-shimmer w-14 h-16 rounded-lg" />
                <div className="skeleton-shimmer h-3 w-16 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white">

      {/* Toolbar */}
      <div className="flex items-center justify-between px-6 py-1.5 border-b border-gray-100 shrink-0 gap-4">
        {/* Left: breadcrumb */}
        <div className="flex items-center gap-2 min-w-0">
          <nav className="flex items-center gap-1 text-[13px] min-w-0">
            {path.map((entry, i) => {
              const label = entry.kind === 'root' ? 'Projects' : entry.name;
              const isLast = i === path.length - 1;
              return (
                <span key={i} className="flex items-center gap-1 min-w-0">
                  {i > 0 && <ChevronRight size={12} className="text-gray-300 shrink-0" />}
                  {isLast ? (
                    <span className="font-semibold text-gray-800 truncate">{label}</span>
                  ) : (
                    <button
                      onClick={() => goToIndex(i)}
                      className="text-gray-500 hover:text-gray-800 hover:underline truncate transition-colors"
                    >
                      {label}
                    </button>
                  )}
                </span>
              );
            })}
          </nav>
        </div>

        {/* Right: new button */}
        <div className="flex items-center gap-2 shrink-0">
          {renderNewButton()}
        </div>
      </div>

      {/* Content */}
      <div
        className="flex-1 overflow-y-auto px-6 py-6"
        onClick={e => { if (e.target === e.currentTarget) setSelectedKey(null); }}
        onContextMenu={e => {
          e.preventDefault();
          const x = Math.min(e.clientX, window.innerWidth - 170);
          const y = Math.min(e.clientY, window.innerHeight - 150);
          setBgMenu({ x, y });
          setMenu(null);
        }}
      >
        {items.length === 0 ? renderEmpty() : (
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))' }}
            onClick={e => { if (e.target === e.currentTarget) setSelectedKey(null); }}
            onContextMenu={e => {
              if ((e.target as HTMLElement).closest('button[data-item]')) return;
              e.preventDefault();
              e.stopPropagation();
              const x = Math.min(e.clientX, window.innerWidth - 170);
              const y = Math.min(e.clientY, window.innerHeight - 150);
              setBgMenu({ x, y });
              setMenu(null);
            }}
          >
            {items.map(renderGridItem)}
          </div>
        )}
      </div>

      {/* Context menu */}
      {menu && (
        <div
          ref={menuRef}
          className="fixed bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[156px] z-50"
          style={{ top: menu.y, left: menu.x }}
        >
          <button
            onClick={() => { setRenameTarget(menu.target); setRenameName(menu.target.name); setMenu(null); }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50"
          >
            <Pencil size={12} /> Rename
          </button>
          {canEdit && (
            <button
              onClick={() => {
                const item = items.find(i => i.menuTarget.type === menu.target.type && i.menuTarget.id === menu.target.id);
                if (item) setPermissionsTarget(item.permissionsTarget);
                setMenu(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50"
            >
              <ShieldCheck size={12} /> Permissions
            </button>
          )}
          {menu.target.type === 'project' && canEdit && (
            <button
              onClick={() => { setCreateCtx({ type: 'folder', projectId: menu.target.id, parentFolderId: null }); setCreateName(''); setMenu(null); }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50"
            >
              <FolderPlus size={12} /> Add folder
            </button>
          )}
          {menu.target.type === 'folder' && canEdit && (
            <>
              <button
                onClick={() => { setCreateCtx({ type: 'folder', projectId: menu.target.projectId, parentFolderId: menu.target.id }); setCreateName(''); setMenu(null); }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50"
              >
                <FolderPlus size={12} /> Add subfolder
              </button>
              <button
                onClick={() => { setCreateCtx({ type: 'canvas', projectId: menu.target.projectId, folderId: menu.target.id }); setCreateName(''); setMenu(null); }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50"
              >
                <FilePlus size={12} /> Add canvas
              </button>
            </>
          )}
          {canDelete && (
            <>
              <hr className="my-1 border-gray-100" />
              <button
                onClick={() => { setPendingDelete(menu.target); setMenu(null); }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-red-600 hover:bg-red-50"
              >
                <Trash2 size={12} /> Delete
              </button>
            </>
          )}
        </div>
      )}

      {/* Background context menu (right-click on empty area) */}
      {bgMenu && canEdit && (
        <div
          ref={bgMenuRef}
          className="fixed bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[160px] z-50"
          style={{ top: bgMenu.y, left: bgMenu.x }}
        >
          {current.kind === 'root' && (
            <button
              onClick={() => { setCreateName(''); setCreateCtx({ type: 'project' }); setBgMenu(null); }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50"
            >
              <FolderPlus size={12} /> New Project
            </button>
          )}
          {current.kind === 'project' && (
            <button
              onClick={() => { setCreateName(''); setCreateCtx({ type: 'folder', projectId: current.id, parentFolderId: null }); setBgMenu(null); }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50"
            >
              <FolderPlus size={12} /> New Folder
            </button>
          )}
          {current.kind === 'folder' && (
            <>
              <button
                onClick={() => { setCreateName(''); setCreateCtx({ type: 'folder', projectId: current.projectId, parentFolderId: current.id }); setBgMenu(null); }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50"
              >
                <FolderPlus size={12} /> New Folder
              </button>
              <button
                onClick={() => { setCreateName(''); setCreateCtx({ type: 'canvas', projectId: current.projectId, folderId: current.id }); setBgMenu(null); }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-gray-700 hover:bg-gray-50"
              >
                <FilePlus size={12} /> New Canvas
              </button>
            </>
          )}
        </div>
      )}

      {/* Create modal */}
      {createCtx && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center px-4" onClick={() => setCreateCtx(null)}>
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 className="text-[15px] font-semibold text-gray-900 mb-4">
              {createCtx.type === 'project' ? 'New Project' : createCtx.type === 'folder' ? 'New Folder' : 'New Canvas'}
            </h3>
            <input
              ref={createRef}
              value={createName}
              onChange={e => setCreateName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') setCreateCtx(null); }}
              placeholder={`Enter ${createCtx.type} name…`}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[13px] outline-none focus:ring-2 focus:ring-primary-400 mb-4"
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setCreateCtx(null)} className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={!createName.trim()}
                className="px-4 py-2 text-[12.5px] font-semibold bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-lg transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center px-4" onClick={() => setRenameTarget(null)}>
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 className="text-[15px] font-semibold text-gray-900 mb-4">Rename</h3>
            <input
              ref={renameRef}
              value={renameName}
              onChange={e => setRenameName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleRename(); if (e.key === 'Escape') setRenameTarget(null); }}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[13px] outline-none focus:ring-2 focus:ring-primary-400 mb-4"
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setRenameTarget(null)} className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                Cancel
              </button>
              <button
                onClick={handleRename}
                disabled={!renameName.trim()}
                className="px-4 py-2 text-[12.5px] font-semibold bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-lg transition-colors"
              >
                Rename
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {pendingDelete && (
        <ConfirmDialog
          title={`Delete ${pendingDelete.type}?`}
          description={`"${pendingDelete.name}" and all its contents will be permanently deleted. This cannot be undone.`}
          confirmLabel="Delete"
          variant="danger"
          onConfirm={handleDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {/* Permissions modal */}
      {permissionsTarget && (
        <CanvasPermissionsModal
          workspaceId={workspaceId}
          item={permissionsTarget}
          onClose={() => setPermissionsTarget(null)}
          onSaved={updated => {
            setPermissionsTarget(null);
            setProjects(prev => prev.map(p => {
              if (permissionsTarget.type === 'project' && p.id === permissionsTarget.id) {
                return { ...p, ...updated };
              }
              return {
                ...p,
                folders: updateFolderPerms(p.folders, permissionsTarget, updated),
              };
            }));
          }}
        />
      )}
    </div>
  );
}
