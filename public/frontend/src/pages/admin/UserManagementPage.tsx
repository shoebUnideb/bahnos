import { useState, useRef, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  UserPlus, MoreHorizontal, ShieldCheck, ShieldOff,
  UserX, UserCheck, Trash2, ExternalLink, Copy, Check,
  ChevronRight, MessageSquare,
} from 'lucide-react';
import { useApiList } from '../../hooks/useApi';
import { usersApi } from '../../api/users';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Avatar from '../../components/ui/Avatar';
import CreateMentorModal from '../../components/ui/CreateMentorModal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import type { ConfirmVariant } from '../../components/ui/ConfirmDialog';
import type { Role, User } from '../../types';

/* ── Constants ─────────────────────────────────────────────────────── */

const ROLE_FILTER: { label: string; value: Role | 'all' }[] = [
  { label: 'All',      value: 'all'        },
  { label: 'Students', value: 'student'    },
  { label: 'Mentors',  value: 'mentor'     },
  { label: 'Admins',   value: 'superadmin' },
];

const ROLES: { value: Role; label: string; color: string }[] = [
  { value: 'student',    label: 'Student',    color: 'bg-green-100 text-green-700'      },
  { value: 'mentor',     label: 'Mentor',     color: 'bg-primary-100 text-primary-700'  },
  { value: 'superadmin', label: 'Superadmin', color: 'bg-purple-100 text-purple-700'    },
];

/* ── Types ──────────────────────────────────────────────────────────── */

interface PendingAction {
  userId: number;
  action: string;
  value?: string;
  // dialog props
  title: string;
  description: string;
  confirmLabel: string;
  variant: ConfirmVariant;
}

/* ── Small helpers ──────────────────────────────────────────────────── */

function roleBadge(role: string) {
  const r = ROLES.find(x => x.value === role);
  return (
    <span className={`text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${r?.color ?? 'bg-gray-100 text-gray-600'}`}>
      {r?.label ?? role}
    </span>
  );
}

function statusBadge(u: User) {
  if (!u.is_active) return <span className="text-[11px] font-medium text-red-500">Deactivated</span>;
  if (!u.is_approved) return <span className="text-[11px] font-medium text-orange-500">Pending</span>;
  return <span className="text-[11px] font-medium text-green-600">Active</span>;
}

function displayName(u: User) {
  return [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username;
}

/* ── Per-row Dropdown ───────────────────────────────────────────────── */

interface DropdownProps {
  user: User;
  onClose: () => void;
  onRequestAction: (p: PendingAction) => void;
  onCopyEmail: () => void;
}

function UserDropdown({ user, onClose, onRequestAction, onCopyEmail }: DropdownProps) {
  const [showRoles, setShowRoles] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const name = displayName(user);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  function request(action: string, value?: string) {
    const roleLabel = ROLES.find(r => r.value === value)?.label ?? value;
    const map: Record<string, Omit<PendingAction, 'userId' | 'action' | 'value'>> = {
      approve: {
        title: `Approve ${name}?`,
        description: 'They will gain full platform access.',
        confirmLabel: 'Approve',
        variant: 'default',
      },
      unapprove: {
        title: `Revoke access for ${name}?`,
        description: 'They will lose platform access until re-approved.',
        confirmLabel: 'Revoke access',
        variant: 'warning',
      },
      deactivate: {
        title: `Deactivate ${name}?`,
        description: 'Their account will be suspended. They won\'t be able to log in.',
        confirmLabel: 'Deactivate',
        variant: 'warning',
      },
      activate: {
        title: `Reactivate ${name}?`,
        description: 'Their account will be restored and they can log in again.',
        confirmLabel: 'Reactivate',
        variant: 'default',
      },
      role: {
        title: `Change role to ${roleLabel}?`,
        description: `${name}'s permissions will change immediately.`,
        confirmLabel: `Set to ${roleLabel}`,
        variant: 'warning',
      },
      delete: {
        title: `Delete ${name}?`,
        description: 'This permanently deletes their account and all data. This cannot be undone.',
        confirmLabel: 'Delete permanently',
        variant: 'danger',
      },
    };
    const meta = map[action];
    if (!meta) return;
    onClose();
    onRequestAction({ userId: user.id, action, value, ...meta });
  }

  return (
    <div
      ref={ref}
      className="absolute right-0 top-full mt-1 z-30 w-52 bg-white rounded-xl shadow-xl border border-[#e0e0e0] py-1 text-[13px]"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-gray-100">
        <p className="font-semibold text-gray-900 truncate">{name}</p>
        <p className="text-[11px] text-gray-400 truncate">@{user.username}</p>
      </div>

      <button
        onClick={() => { onClose(); navigate(`/profiles/${user.id}`); }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-gray-50 text-gray-700 transition-colors"
      >
        <ExternalLink size={13} className="text-gray-400 shrink-0" /> View full profile
      </button>

      <button
        onClick={() => {
          onClose();
          navigate('/admin/messages', {
            state: {
              openUser: {
                id:              user.id,
                username:        user.username,
                first_name:      user.first_name ?? '',
                last_name:       user.last_name  ?? '',
                role:            user.role,
                profile_picture: user.profile_picture,
              },
            },
          });
        }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-gray-50 text-gray-700 transition-colors"
      >
        <MessageSquare size={13} className="text-gray-400 shrink-0" /> Send message
      </button>

      <button
        onClick={() => { navigator.clipboard.writeText(user.email); onClose(); onCopyEmail(); }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-gray-50 text-gray-700 transition-colors"
      >
        <Copy size={13} className="text-gray-400 shrink-0" /> Copy email
      </button>

      <div className="my-1 border-t border-gray-100" />

      {/* Change role submenu */}
      <div className="relative" onMouseEnter={() => setShowRoles(true)} onMouseLeave={() => setShowRoles(false)}>
        <button className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2 hover:bg-gray-50 text-gray-700 transition-colors">
          <span className="flex items-center gap-2.5">
            <ShieldCheck size={13} className="text-gray-400 shrink-0" /> Change role
          </span>
          <ChevronRight size={12} className="text-gray-400" />
        </button>
        {showRoles && (
          <div className="absolute right-full top-0 mr-1 w-40 bg-white rounded-xl shadow-xl border border-[#e0e0e0] py-1 z-40">
            {ROLES.map(r => (
              <button
                key={r.value}
                onClick={() => request('role', r.value)}
                disabled={user.role === r.value}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-[13px] hover:bg-gray-50 transition-colors disabled:opacity-40 disabled:cursor-default ${
                  user.role === r.value ? 'font-semibold text-primary-600' : 'text-gray-700'
                }`}
              >
                {r.label}
                {user.role === r.value && <Check size={12} className="text-primary-500" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Approve / Unapprove */}
      {user.is_active && (
        <button
          onClick={() => request(user.is_approved ? 'unapprove' : 'approve')}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-gray-50 text-gray-700 transition-colors"
        >
          {user.is_approved
            ? <><ShieldOff size={13} className="text-orange-400 shrink-0" /> Unapprove access</>
            : <><ShieldCheck size={13} className="text-green-500 shrink-0" /> Approve access</>
          }
        </button>
      )}

      {/* Activate / Deactivate */}
      <button
        onClick={() => request(user.is_active ? 'deactivate' : 'activate')}
        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-gray-50 transition-colors"
      >
        {user.is_active
          ? <><UserX size={13} className="text-red-400 shrink-0" /><span className="text-red-500">Deactivate account</span></>
          : <><UserCheck size={13} className="text-green-500 shrink-0" /><span className="text-green-600">Reactivate account</span></>
        }
      </button>

      <div className="my-1 border-t border-gray-100" />

      <button
        onClick={() => request('delete')}
        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-red-50 text-red-500 transition-colors"
      >
        <Trash2 size={13} className="shrink-0" /> Delete user
      </button>
    </div>
  );
}

/* ── Main Page ──────────────────────────────────────────────────────── */

export default function UserManagementPage() {
  const [filter, setFilter]         = useState<Role | 'all'>('all');
  const [search, setSearch]         = useState('');
  const [showModal, setShowModal]   = useState(false);
  const [openDropdown, setOpenDropdown] = useState<number | null>(null);
  const [pending, setPending]       = useState<PendingAction | null>(null);
  const [busy, setBusy]             = useState(false);
  const [toast, setToast]           = useState<string | null>(null);
  const { data: users, loading, refetch } = useApiList(usersApi.list);

  const filtered = users.filter(u => {
    const matchRole   = filter === 'all' || u.role === filter;
    const matchSearch = [u.username, u.email, u.first_name, u.last_name]
      .filter(Boolean)
      .some(s => s!.toLowerCase().includes(search.toLowerCase()));
    return matchRole && (search === '' || matchSearch);
  });

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function executeAction() {
    if (!pending) return;
    setBusy(true);
    try {
      const { userId, action, value } = pending;
      if (action === 'role' && value) {
        await usersApi.update(userId, { role: value });
        showToast('Role updated.');
      } else if (action === 'approve') {
        await usersApi.update(userId, { is_approved: true });
        showToast('User approved.');
      } else if (action === 'unapprove') {
        await usersApi.update(userId, { is_approved: false });
        showToast('Approval revoked.');
      } else if (action === 'deactivate') {
        await usersApi.update(userId, { is_active: false });
        showToast('Account deactivated.');
      } else if (action === 'activate') {
        await usersApi.update(userId, { is_active: true });
        showToast('Account reactivated.');
      } else if (action === 'delete') {
        await usersApi.delete(userId);
        showToast('User deleted.');
      }
      setPending(null);
      refetch();
    } catch {
      showToast('Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="User Management"
        subtitle={`${filtered.length} user${filtered.length !== 1 ? 's' : ''}`}
        actions={
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold rounded-lg shadow-sm transition-colors"
          >
            <UserPlus size={15} /> Create Mentor
          </button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="flex rounded-lg border border-gray-200 overflow-hidden">
          {ROLE_FILTER.map(f => (
            <button key={f.value} onClick={() => setFilter(f.value)}
              className={['px-3.5 py-1.5 text-[12px] font-medium transition-colors',
                filter === f.value ? 'bg-primary-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50',
              ].join(' ')}>
              {f.label}
            </button>
          ))}
        </div>
        <input type="search" placeholder="Search users…" value={search}
          onChange={e => setSearch(e.target.value)}
          className="px-3.5 py-1.5 text-[13px] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 w-full sm:w-56" />
      </div>

      {/* Table */}
      <Card padding="none" className="overflow-x-auto">
        {loading ? (
          <p className="text-center text-gray-400 py-10">Loading…</p>
        ) : (
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-widest text-gray-400">User</th>
                <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-widest text-gray-400 hidden sm:table-cell">Email</th>
                <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-widest text-gray-400">Role</th>
                <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-widest text-gray-400 hidden md:table-cell">Status</th>
                <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-widest text-gray-400 hidden lg:table-cell">Joined</th>
                <th className="px-5 py-3 w-10" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((u, i) => {
                const name = displayName(u);
                return (
                  <tr key={u.id}
                    className={`${i < filtered.length - 1 ? 'border-b border-gray-50' : ''} hover:bg-gray-50/60 transition-colors`}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={name} size="sm" />
                        <div>
                          <p className="font-semibold text-gray-800">{name}</p>
                          <p className="text-[11px] text-gray-400">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-gray-500 hidden sm:table-cell">{u.email}</td>
                    <td className="px-5 py-3.5">{roleBadge(u.role)}</td>
                    <td className="px-5 py-3.5 hidden md:table-cell">{statusBadge(u)}</td>
                    <td className="px-5 py-3.5 text-gray-400 hidden lg:table-cell">
                      {u.date_joined
                        ? new Date(u.date_joined).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                        : '—'}
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="relative flex justify-end">
                        <button
                          onClick={e => { e.stopPropagation(); setOpenDropdown(openDropdown === u.id ? null : u.id); }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                        >
                          <MoreHorizontal size={16} />
                        </button>
                        {openDropdown === u.id && (
                          <UserDropdown
                            user={u}
                            onClose={() => setOpenDropdown(null)}
                            onRequestAction={setPending}
                            onCopyEmail={() => showToast('Email copied.')}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {!loading && filtered.length === 0 && (
          <p className="text-center text-gray-400 py-10">No users found.</p>
        )}
      </Card>

      {/* Modals */}
      <AnimatePresence>
        {showModal && (
          <CreateMentorModal
            key="create-mentor"
            onClose={() => setShowModal(false)}
            onCreated={() => { setShowModal(false); refetch(); }}
          />
        )}

        {pending && (
          <ConfirmDialog
            key="confirm-action"
            title={pending.title}
            description={pending.description}
            confirmLabel={pending.confirmLabel}
            variant={pending.variant}
            busy={busy}
            onConfirm={executeAction}
            onCancel={() => !busy && setPending(null)}
          />
        )}
      </AnimatePresence>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 bg-gray-900 text-white text-[13px] font-medium rounded-xl shadow-lg pointer-events-none">
          <Check size={14} className="text-green-400 shrink-0" />
          {toast}
        </div>
      )}
    </div>
  );
}
