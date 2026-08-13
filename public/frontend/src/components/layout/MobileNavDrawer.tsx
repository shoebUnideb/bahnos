import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  X, LayoutDashboard, Users, MessageSquare, Settings, Store, LayoutGrid, Newspaper,
  Home, BookOpen, CheckSquare, GitBranch, ClipboardList, ArrowLeft, Palette, ChevronRight, LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspaceSafe } from '../../context/WorkspaceContext';
import Avatar from '../ui/Avatar';
import ThemePicker from '../ui/ThemePicker';
import FontPicker from '../ui/FontPicker';
import type { Role } from '../../types';

const MAIN_NAV: Record<Role, { label: string; to: string; icon: React.ReactNode }[]> = {
  student: [
    { label: 'Feed',       to: '/feed',              icon: <Newspaper size={16} /> },
    { label: 'Dashboard',  to: '/student/dashboard', icon: <LayoutDashboard size={16} /> },
    { label: 'Messages',   to: '/messages',          icon: <MessageSquare size={16} /> },
    { label: 'Directory',  to: '/marketplace',       icon: <Store size={16} /> },
    { label: 'Workspaces', to: '/workspaces',        icon: <LayoutGrid size={16} /> },
  ],
  mentor: [
    { label: 'Feed',       to: '/feed',             icon: <Newspaper size={16} /> },
    { label: 'Dashboard',  to: '/mentor/dashboard', icon: <LayoutDashboard size={16} /> },
    { label: 'Messages',   to: '/mentor/messages',  icon: <MessageSquare size={16} /> },
    { label: 'Directory',  to: '/marketplace',      icon: <Store size={16} /> },
    { label: 'Workspaces', to: '/workspaces',       icon: <LayoutGrid size={16} /> },
  ],
  superadmin: [
    { label: 'Dashboard',  to: '/admin/dashboard', icon: <LayoutDashboard size={16} /> },
    { label: 'Users',      to: '/admin/users',     icon: <Users size={16} /> },
    { label: 'Feed',       to: '/feed',            icon: <Newspaper size={16} /> },
    { label: 'Workspaces', to: '/workspaces',      icon: <LayoutGrid size={16} /> },
    { label: 'Messages',   to: '/admin/messages',  icon: <MessageSquare size={16} /> },
    { label: 'Directory',  to: '/marketplace',     icon: <Store size={16} /> },
    { label: 'Settings',   to: '/admin/settings',  icon: <Settings size={16} /> },
  ],
};

const WS_NAV = [
  { label: 'Home',      path: '',           icon: <Home size={15} />          },
  { label: 'Resources', path: '/resources', icon: <BookOpen size={15} />      },
  { label: 'Members',   path: '/members',   icon: <Users size={15} />         },
  { label: 'Tasks',     path: '/tasks',     icon: <CheckSquare size={15} />   },
  { label: 'Projects',  path: '/canvas',    icon: <GitBranch size={15} />     },
  { label: 'Chat',      path: '/chat',      icon: <MessageSquare size={15} /> },
];

const navLink = (isActive: boolean) =>
  `flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors ${
    isActive ? 'bg-gray-100 text-gray-900' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
  }`;

export default function MobileNavDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const ctx = useWorkspaceSafe();
  const workspace = ctx?.workspace ?? null;
  const isOwner = ctx?.isOwner ?? false;
  const [showAppearance, setShowAppearance] = useState(false);

  // Lock body scroll when open
  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!user) return null;

  const displayName = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.username;
  const mainNavItems = MAIN_NAV[user.role] ?? [];
  const close = () => onClose();

  const handleLogout = () => {
    close();
    logout();
    navigate('/login');
  };

  return (
    <div className={['fixed inset-0 z-[60] lg:hidden', open ? 'pointer-events-auto' : 'pointer-events-none'].join(' ')}>
      {/* Backdrop */}
      <div
        className={['absolute inset-0 bg-black/50 transition-opacity duration-200', open ? 'opacity-100' : 'opacity-0'].join(' ')}
        onClick={close}
      />

      {/* Drawer panel */}
      <div className={['absolute left-0 top-0 bottom-0 z-50 w-[280px] bg-white shadow-2xl flex flex-col overflow-hidden transition-transform duration-200', open ? 'translate-x-0' : '-translate-x-full'].join(' ')}>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gray-100 border-b border-gray-200 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={displayName} src={user.profile_picture ?? undefined} size="sm" />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-gray-900 truncate">{displayName}</p>
              <p className="text-[11px] text-gray-400">@{user.username}</p>
            </div>
          </div>
          <button
            onClick={close}
            className="shrink-0 p-1.5 rounded-md text-gray-500 hover:bg-gray-200 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
          {workspace ? (
            <>
              <div className="px-2.5 py-1.5">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">
                  {workspace.name}
                </p>
              </div>

              <button
                onClick={() => { navigate('/workspaces'); close(); }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors"
              >
                <ArrowLeft size={15} /> Back to platform
              </button>

              {WS_NAV.map(item => {
                const base = `/w/${workspace.slug}`;
                const to = item.path ? `${base}${item.path}` : base;
                return (
                  <NavLink
                    key={item.label}
                    to={to}
                    end={item.path === ''}
                    onClick={close}
                    className={({ isActive }) => navLink(isActive)}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {item.label}
                  </NavLink>
                );
              })}

              {isOwner && (
                <>
                  <NavLink
                    to={`/w/${workspace.slug}/submissions`}
                    onClick={close}
                    className={({ isActive }) => navLink(isActive)}
                  >
                    <span className="shrink-0"><ClipboardList size={15} /></span>
                    Submissions
                  </NavLink>
                  <NavLink
                    to={`/w/${workspace.slug}/settings`}
                    onClick={close}
                    className={({ isActive }) => navLink(isActive)}
                  >
                    <span className="shrink-0"><Settings size={15} /></span>
                    Settings
                  </NavLink>
                </>
              )}
            </>
          ) : (
            mainNavItems.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={close}
                className={({ isActive }) => navLink(isActive)}
              >
                <span className="shrink-0">{item.icon}</span>
                {item.label}
              </NavLink>
            ))
          )}
        </nav>

        {/* Footer: appearance + logout */}
        <div className="border-t border-gray-200 shrink-0">
          <button
            onClick={() => setShowAppearance(o => !o)}
            className="w-full flex items-center justify-between px-4 py-3 text-[13px] text-gray-600 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Palette size={15} />
              <span>Appearance</span>
            </div>
            <ChevronRight size={13} className={`transition-transform duration-150 ${showAppearance ? 'rotate-90' : ''}`} />
          </button>

          {showAppearance && (
            <div className="px-4 pb-4 pt-1 space-y-4 bg-gray-50 border-t border-gray-100">
              <ThemePicker />
              <div>
                <p className="text-[12px] font-semibold text-gray-700 mb-2">Font style</p>
                <FontPicker upward />
              </div>
            </div>
          )}

          <div className="border-t border-gray-100">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-4 py-3 text-[13px] font-medium text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut size={15} />
              Log out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
