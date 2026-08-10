import { useRef, useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Users, ClipboardList,
  MessageSquare, Settings, X,
  ChevronLeft, ChevronRight, ShieldCheck, Building2, FileCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Role } from '../../types';
import Avatar from '../ui/Avatar';
import ThemePicker from '../ui/ThemePicker';
import FontPicker from '../ui/FontPicker';

interface NavItem { label: string; to: string; icon: React.ReactNode }

const NAV_ITEMS: Record<Role, NavItem[]> = {
  user: [
    { label: 'Dashboard',        to: '/user/dashboard',                icon: <LayoutDashboard size={16} className="md:w-4 md:h-4 w-5 h-5" /> },
    { label: 'Messages',         to: '/messages',                      icon: <MessageSquare size={16} className="md:w-4 md:h-4 w-5 h-5" /> },
    { label: 'Organisations',    to: '/opportunities/orgs',            icon: <Building2 size={16} className="md:w-4 md:h-4 w-5 h-5" /> },
    { label: 'My Applications',  to: '/opportunities/my-applications', icon: <ClipboardList size={16} className="md:w-4 md:h-4 w-5 h-5" /> },
  ],
  organisation: [
    { label: 'Dashboard',        to: '/organisation/dashboard',        icon: <LayoutDashboard size={16} className="md:w-4 md:h-4 w-5 h-5" /> },
    { label: 'Messages',         to: '/organisation/messages',         icon: <MessageSquare size={16} className="md:w-4 md:h-4 w-5 h-5" /> },
    { label: 'Organisations',    to: '/opportunities/orgs',            icon: <Building2 size={16} className="md:w-4 md:h-4 w-5 h-5" /> },
    { label: 'My Applications',  to: '/opportunities/my-applications', icon: <ClipboardList size={16} className="md:w-4 md:h-4 w-5 h-5" /> },
  ],
  admin: [
    { label: 'Dashboard',        to: '/admin/dashboard',               icon: <LayoutDashboard size={16} /> },
    { label: 'Messages',         to: '/admin/messages',                icon: <MessageSquare size={16} /> },
    { label: 'Users',            to: '/admin/users',                   icon: <Users size={16} /> },
    { label: 'Audit Log',        to: '/admin/audit-log',               icon: <ShieldCheck size={16} /> },
    { label: 'Settings',         to: '/admin/settings',                icon: <Settings size={16} /> },
    { label: 'Organisations',    to: '/opportunities/orgs',            icon: <Building2 size={16} /> },
    { label: 'My Applications',  to: '/opportunities/my-applications', icon: <ClipboardList size={16} /> },
    { label: 'Org Applications', to: '/admin/org-applications',        icon: <FileCheck size={16} /> },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  user: 'User', organisation: 'Organisation', admin: 'Admin',
};

function Tooltip({ label }: { label: string }) {
  return (
    <span className="absolute left-full ml-2 px-2 py-1 bg-gray-900 text-white text-[11px] font-medium rounded-md whitespace-nowrap opacity-0 group-hover/tip:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg">
      {label}
    </span>
  );
}

interface SidebarProps {
  width?: number;
  collapsed?: boolean;
  onToggle?: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  isMobile?: boolean;
}

export default function Sidebar({ width, collapsed = false, onToggle, mobileOpen = false, onMobileClose, isMobile = false }: SidebarProps) {
  const { user } = useAuth();
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const appearanceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!appearanceOpen) return;
    function handler(e: MouseEvent) {
      if (appearanceRef.current && !appearanceRef.current.closest('[data-appearance-root]')?.contains(e.target as Node)) {
        setAppearanceOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [appearanceOpen]);

  if (!user) return null;

  const items = NAV_ITEMS[user.role] ?? [];
  const displayName = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.username;

  return (
    <aside
      className={[
        'fixed top-0 bottom-14 left-0 z-40 flex flex-col bg-gray-100 border-r border-gray-200 overflow-hidden',
        'transition-all duration-200',
        isMobile
          ? `w-full ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`
          : 'top-10 bottom-0 translate-x-0',
      ].join(' ')}
      style={!isMobile ? { width: width ?? 204 } : undefined}
    >
      {/* Role label / mobile close */}
      <div className={['px-4 py-2.5 shrink-0 flex items-center', collapsed && !isMobile ? 'justify-center' : 'justify-between'].join(' ')}>
        {isMobile ? (
          <>
            <span className="text-[13px] font-semibold uppercase tracking-widest text-gray-400">
              {ROLE_LABEL[user.role]}
            </span>
            <button
              onClick={onMobileClose}
              className="p-1.5 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-colors"
              aria-label="Close menu"
            >
              <X size={15} />
            </button>
          </>
        ) : collapsed ? (
          <div className="w-1.5 h-1.5 rounded-full bg-primary-500" />
        ) : (
          <span className="text-[10.5px] font-semibold uppercase tracking-widest text-gray-400">
            {ROLE_LABEL[user.role]}
          </span>
        )}
      </div>

      {/* Nav */}
      <nav className={['flex-1 overflow-y-auto px-2 py-2', collapsed ? 'flex flex-col items-center gap-1' : 'space-y-0.5'].join(' ')}>
        {items.map(item => collapsed ? (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              [
                'flex items-center justify-center w-9 h-9 rounded-lg transition-colors relative group/tip',
                isActive ? 'bg-white text-gray-900' : 'text-gray-600 hover:bg-gray-200 hover:text-gray-900',
              ].join(' ')
            }
          >
            <span className="shrink-0">{item.icon}</span>
            <Tooltip label={item.label} />
          </NavLink>
        ) : (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              [
                'flex items-center gap-2.5 px-2.5 py-1 md:py-1 py-3 rounded-md text-[15px] md:text-[12.5px] font-medium transition-colors',
                isActive ? 'bg-white text-gray-900' : 'text-gray-600 hover:bg-gray-200 hover:text-gray-900',
              ].join(' ')
            }
          >
            <span className="shrink-0">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="relative px-3.5 py-3 bg-gray-200 border-t border-gray-300 shrink-0" data-appearance-root>

        {collapsed ? (
          <div className="flex justify-center">
            <Avatar name={displayName} src={user.profile_picture ?? undefined} size="sm" />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Avatar name={displayName} src={user.profile_picture ?? undefined} size="sm" />
            <span className="text-[11.5px] text-gray-600 truncate flex-1">{displayName}</span>
            <button
              onClick={() => setAppearanceOpen(o => !o)}
              title="Appearance settings"
              className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <Settings size={14} />
            </button>
          </div>
        )}

        {/* Appearance popup */}
        {appearanceOpen && !collapsed && (
          <div
            ref={appearanceRef}
            className="fixed bottom-16 left-0 w-64 max-w-[calc(100vw-1rem)] bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <p className="text-[13px] font-bold text-gray-900">Appearance</p>
              <button
                onClick={() => setAppearanceOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              >
                <X size={13} />
              </button>
            </div>
            <div className="px-4 py-4 space-y-5 max-h-[70vh] overflow-y-auto">
              <ThemePicker />
              <div>
                <p className="text-[12px] font-semibold text-gray-700 mb-2">Font style</p>
                <FontPicker upward />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Collapse toggle — desktop only */}
      {!isMobile && (
      <button
        onClick={onToggle}
        className={[
          'flex items-center py-2.5 border-t border-gray-300 text-[12px] font-medium text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors shrink-0',
          collapsed ? 'justify-center px-0' : 'gap-1.5 px-3',
        ].join(' ')}
      >
        {collapsed
          ? <ChevronRight size={14} />
          : <><ChevronLeft size={14} /><span>Collapse</span></>
        }
      </button>
      )}
    </aside>
  );
}
