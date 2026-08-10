import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft } from 'lucide-react';
import { useApiList } from '../../hooks/useApi';
import { useParams, useNavigate } from 'react-router-dom';
import { usersApi } from '../../api/users';
import { adminApi } from '../../api/admin';
import type { AdminConversation } from '../../api/admin';
import apiClient from '../../api/apiClient';
import PageHeader from '../../components/ui/PageHeader';
import type { Role, User } from '../../types';

const ROLE_FILTER: { label: string; value: Role | 'all' }[] = [
  { label: 'All',           value: 'all'          },
  { label: 'Users',         value: 'user'         },
  { label: 'Organisations', value: 'organisation' },
  { label: 'Admins',        value: 'admin'        },
];

type ConfirmState =
  | { type: 'delete';  user: User }
  | { type: 'suspend'; user: User }
  | { type: 'role';    user: User; newRole: Role }
  | null;

// ── Reset Password Modal ──────────────────────────────────────────────────────

function ResetPasswordModal({ user, onClose, onSuccess }: {
  user: User; onClose: () => void; onSuccess: (msg: string) => void;
}) {
  const [pw, setPw]           = useState('');
  const [show, setShow]       = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr]         = useState('');

  const submit = async () => {
    if (pw.length < 8) { setErr('Password must be at least 8 characters.'); return; }
    setLoading(true); setErr('');
    try {
      await apiClient.initCsrf();
      await adminApi.resetPassword(user.id, pw);
      onSuccess(`Password reset for ${user.username}.`);
      onClose();
    } catch (e: unknown) {
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setErr(detail || 'Failed to reset password.');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white border border-gray-200 rounded-sm shadow-lg p-5 w-full max-w-sm mx-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-[14px] font-semibold text-gray-900">Reset password — @{user.username}</p>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
        </div>
        <p className="text-[12.5px] text-gray-500 mb-3">New password will not be sent to the user. Share it directly.</p>
        <div className="relative mb-2">
          <input
            type={show ? 'text' : 'password'}
            value={pw}
            onChange={e => setPw(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full px-3 py-2 text-[13px] border border-gray-200 rounded-sm focus:outline-none focus:ring-1 focus:ring-gray-400 pr-14"
          />
          <button type="button" onClick={() => setShow(s => !s)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-gray-400 hover:text-gray-600">
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
        {err && <p className="text-[11.5px] text-red-500 mb-2">{err}</p>}
        <div className="flex gap-2 justify-end mt-4">
          <button onClick={onClose} className="px-3 py-1.5 text-[12.5px] text-gray-600 border border-gray-200 hover:bg-gray-50 rounded-sm transition-colors">
            Cancel
          </button>
          <button onClick={submit} disabled={loading}
            className="px-3 py-1.5 text-[12.5px] text-white bg-gray-800 hover:bg-gray-900 rounded-sm transition-colors disabled:opacity-50">
            {loading ? 'Resetting…' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── View Messages Modal ───────────────────────────────────────────────────────

interface MsgEntry {
  id: number; body: string; timestamp: string;
  sender: { id: number; username: string; first_name: string; last_name: string; profile_picture: string | null };
}

function ViewMessagesModal({ user, onClose }: { user: User; onClose: () => void }) {
  const [conversations, setConversations] = useState<AdminConversation[]>([]);
  const [thread, setThread]               = useState<MsgEntry[] | null>(null);
  const [partner, setPartner]             = useState<AdminConversation['user'] | null>(null);
  const [loading, setLoading]             = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);

  useEffect(() => {
    adminApi.getConversations(user.id)
      .then((d: unknown) => setConversations(d as AdminConversation[]))
      .finally(() => setLoading(false));
  }, [user.id]);

  const openThread = useCallback(async (conv: AdminConversation) => {
    setPartner(conv.user); setThreadLoading(true);
    try {
      const msgs = await adminApi.getThread(user.id, conv.user.id);
      setThread(msgs as MsgEntry[]);
    } finally { setThreadLoading(false); }
  }, [user.id]);

  const displayName = (u: { first_name: string; last_name: string; username: string }) =>
    `${u.first_name} ${u.last_name}`.trim() || u.username;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white border border-gray-200 rounded-sm shadow-lg w-full max-w-xl mx-4 flex flex-col" style={{ maxHeight: '80vh' }}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 shrink-0">
          <div className="flex items-center gap-2">
            {thread && (
              <button onClick={() => { setThread(null); setPartner(null); }}
                className="text-gray-400 hover:text-gray-700 mr-1">
                <ChevronLeft size={14} />
              </button>
            )}
            <p className="text-[13.5px] font-semibold text-gray-800">
              {thread ? `@${user.username} — @${partner?.username}` : `Conversations — @${user.username}`}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {!thread ? (
            loading ? (
              <p className="py-8 text-center text-[12.5px] text-gray-400">Loading…</p>
            ) : conversations.length === 0 ? (
              <p className="py-8 text-center text-[12.5px] text-gray-400">No conversations.</p>
            ) : (
              conversations.map(conv => (
                <button key={conv.user.id} onClick={() => openThread(conv)}
                  className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 border-b border-gray-100 last:border-0 transition-colors">
                  <div className="min-w-0">
                    <p className="text-[13px] text-gray-800">{displayName(conv.user)}</p>
                    <p className="text-[11.5px] text-gray-400 truncate">{conv.last_message?.body ?? 'No messages'}</p>
                  </div>
                  {conv.unread > 0 && (
                    <span className="text-[11px] text-gray-500 shrink-0 ml-3">{conv.unread} unread</span>
                  )}
                </button>
              ))
            )
          ) : threadLoading ? (
            <p className="py-8 text-center text-[12.5px] text-gray-400">Loading…</p>
          ) : thread.length === 0 ? (
            <p className="py-8 text-center text-[12.5px] text-gray-400">No messages.</p>
          ) : (
            <div className="px-4 py-3 space-y-2.5">
              {thread.map(msg => {
                const isMine = msg.sender.id === user.id;
                return (
                  <div key={msg.id} className={`flex gap-2 ${isMine ? 'flex-row-reverse' : ''}`}>
                    <div className={`max-w-[72%] flex flex-col gap-0.5 ${isMine ? 'items-end' : 'items-start'}`}>
                      <p className="text-[10.5px] text-gray-400">{displayName(msg.sender)}</p>
                      <div className={`px-3 py-2 rounded text-[12.5px] leading-snug border ${isMine ? 'bg-gray-100 border-gray-200 text-gray-800' : 'bg-white border-gray-200 text-gray-800'}`}>
                        {msg.body}
                      </div>
                      <p className="text-[10px] text-gray-300">{new Date(msg.timestamp).toLocaleString()}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-gray-100 shrink-0 text-[11px] text-gray-400">
          Read-only admin view
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function UserManagementPage() {
  const { userId: userIdParam } = useParams<{ userId?: string }>();
  const navigate = useNavigate();
  const targetUserId = userIdParam ? parseInt(userIdParam) : null;

  const [filter, setFilter]       = useState<Role | 'all'>('all');
  const [search, setSearch]       = useState('');
  const [openMenu, setOpenMenu]   = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuPos, setMenuPos]     = useState<{ top: number; right: number } | null>(null);
  const [confirm, setConfirm]     = useState<ConfirmState>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast]         = useState('');
  const [resetPwUser, setResetPwUser]   = useState<User | null>(null);
  const [viewMsgsUser, setViewMsgsUser] = useState<User | null>(null);

  useEffect(() => {
    if (openMenu === null) return;
    const close = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    const closeOnScroll = () => setOpenMenu(null);
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    window.addEventListener('scroll', closeOnScroll, true);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      window.removeEventListener('scroll', closeOnScroll, true);
    };
  }, [openMenu]);

  const { data: users, loading, refetch } = useApiList(usersApi.list);

  useEffect(() => {
    if (!targetUserId || users.length === 0) return;
    setFilter('all'); setSearch('');
    setTimeout(() => {
      const el = document.getElementById(`admin-user-${targetUserId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('bg-primary-50');
        setTimeout(() => el.classList.remove('bg-primary-50'), 2000);
      }
    }, 100);
  }, [targetUserId, users]);

  const filtered = users.filter(u => {
    const matchRole   = filter === 'all' || u.role === filter;
    const matchSearch = [u.username, u.email, u.first_name, u.last_name]
      .filter(Boolean).some(s => s!.toLowerCase().includes(search.toLowerCase()));
    return matchRole && (search === '' || matchSearch);
  });

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const handleApprove   = async (id: number) => { await apiClient.initCsrf(); await usersApi.update(id, { is_approved: true  }); refetch(); showToast('User approved.'); };
  const handleUnapprove = async (id: number) => { await apiClient.initCsrf(); await usersApi.update(id, { is_approved: false }); refetch(); showToast('Approval revoked.'); };

  const handleConfirm = async () => {
    if (!confirm) return;
    setActionLoading(true);
    try {
      await apiClient.initCsrf();
      if (confirm.type === 'delete') {
        await adminApi.deleteUser(confirm.user.id);
        showToast(`${confirm.user.username} deleted.`);
      } else if (confirm.type === 'suspend') {
        const suspended = confirm.user.is_active === false;
        if (suspended) await adminApi.unsuspendUser(confirm.user.id);
        else           await adminApi.suspendUser(confirm.user.id);
        showToast(suspended ? 'User unsuspended.' : 'User suspended.');
      } else if (confirm.type === 'role') {
        const update: Record<string, unknown> = { role: confirm.newRole };
        if (confirm.newRole === 'organisation') update.is_approved = true;
        await usersApi.update(confirm.user.id, update);
        showToast(`Role changed to ${confirm.newRole}.`);
      }
      refetch(); setConfirm(null);
    } finally { setActionLoading(false); }
  };

  const userStatus = (u: User) => {
    if (u.is_active === false) return 'Suspended';
    if (!u.is_approved && u.role === 'organisation') return 'Pending';
    return 'Active';
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="User Management"
        subtitle={`${filtered.length} users`}
      />

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-0 border border-gray-200 rounded-sm overflow-hidden">
          {ROLE_FILTER.map(f => (
            <button key={f.value} onClick={() => setFilter(f.value)}
              className={`px-3 py-1.5 text-[12.5px] transition-colors border-r border-gray-200 last:border-0 ${
                filter === f.value ? 'bg-gray-800 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
              }`}>
              {f.label}
            </button>
          ))}
        </div>
        <input type="search" placeholder="Search…" value={search}
          onChange={e => setSearch(e.target.value)}
          className="px-3 py-1.5 text-[13px] border border-gray-200 rounded-sm focus:outline-none focus:ring-1 focus:ring-gray-400 w-48" />
      </div>

      {/* Table */}
      <div className="border border-gray-200 rounded-sm overflow-hidden">
        {loading ? (
          <p className="text-center text-gray-400 py-10 text-[13px]">Loading…</p>
        ) : (
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">Name</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500 hidden sm:table-cell">Email</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">Role</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500 hidden md:table-cell">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((u, i) => (
                <tr key={u.id} id={`admin-user-${u.id}`}
                  className={`${i < filtered.length - 1 ? 'border-b border-gray-100' : ''} hover:bg-gray-50 transition-colors`}>
                  <td className="px-4 py-3">
                    <p className="text-gray-800">{[u.first_name, u.last_name].filter(Boolean).join(' ') || u.username}</p>
                    <p className="text-[11px] text-gray-400">@{u.username}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">{u.email}</td>
                  <td className="px-4 py-3 text-gray-700 capitalize">{u.role}</td>
                  <td className={`px-4 py-3 hidden md:table-cell ${
                    userStatus(u) === 'Suspended' ? 'text-red-600' :
                    userStatus(u) === 'Pending'   ? 'text-amber-600' : 'text-gray-500'
                  }`}>{userStatus(u)}</td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== 'admin' && (
                      <button
                        onClick={e => {
                          if (openMenu === u.id) { setOpenMenu(null); return; }
                          const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
                          setMenuPos({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
                          setOpenMenu(u.id);
                        }}
                        className="text-[12px] text-gray-400 hover:text-gray-700 px-1.5 py-1 rounded hover:bg-gray-100 transition-colors">
                        •••
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && filtered.length === 0 && (
          <p className="text-center text-gray-400 py-10 text-[13px]">No users found.</p>
        )}
      </div>

      {/* Confirm dialog */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="bg-white border border-gray-200 rounded-sm shadow-lg p-5 w-full max-w-sm mx-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[14px] font-semibold text-gray-900">
                {confirm.type === 'delete'  ? 'Delete account' :
                 confirm.type === 'suspend' ? (confirm.user.is_active === false ? 'Unsuspend user' : 'Suspend user') :
                 'Change role'}
              </p>
              <button onClick={() => setConfirm(null)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
            </div>
            <p className="text-[13px] text-gray-600 mb-5">
              {confirm.type === 'delete'
                ? `${confirm.user.username} will be permanently deactivated. This cannot be undone.`
                : confirm.type === 'suspend'
                ? (confirm.user.is_active === false
                    ? `${confirm.user.username} will be unsuspended and can log in again.`
                    : `${confirm.user.username} will be blocked from logging in.`)
                : `Change ${confirm.user.username} from ${confirm.user.role} to ${(confirm as { type: 'role'; newRole: Role }).newRole}.`}
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirm(null)}
                className="px-3 py-1.5 text-[12.5px] text-gray-600 border border-gray-200 hover:bg-gray-50 rounded-sm transition-colors">
                Cancel
              </button>
              <button onClick={handleConfirm} disabled={actionLoading}
                className={`px-3 py-1.5 text-[12.5px] text-white rounded-sm transition-colors disabled:opacity-50 ${
                  confirm.type === 'delete' ? 'bg-red-600 hover:bg-red-700' : 'bg-gray-800 hover:bg-gray-900'
                }`}>
                {actionLoading ? 'Processing…' :
                 confirm.type === 'delete'  ? 'Delete' :
                 confirm.type === 'suspend' ? (confirm.user.is_active === false ? 'Unsuspend' : 'Suspend') :
                 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-[80] bg-gray-900 text-white text-[12.5px] px-4 py-2.5 rounded-sm shadow-lg">
          {toast}
        </div>
      )}

      {resetPwUser && (
        <ResetPasswordModal user={resetPwUser} onClose={() => setResetPwUser(null)} onSuccess={msg => showToast(msg)} />
      )}
      {viewMsgsUser && (
        <ViewMessagesModal user={viewMsgsUser} onClose={() => setViewMsgsUser(null)} />
      )}

      {/* Portal dropdown — rendered outside overflow-hidden table */}
      {openMenu !== null && menuPos && (() => {
        const u = users.find(x => x.id === openMenu);
        if (!u) return null;
        return createPortal(
          <div
            ref={menuRef}
            style={{ position: 'fixed', top: menuPos.top, right: menuPos.right, zIndex: 9999 }}
            className="w-52 bg-white border border-gray-200 rounded-sm shadow-lg py-1"
            onClick={() => setOpenMenu(null)}
          >
            {u.role === 'organisation' && u.is_approved && (
              <button onClick={() => handleUnapprove(u.id)} className="w-full text-left px-3 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50">
                Revoke approval
              </button>
            )}
            {u.role === 'user' && (
              <button onClick={() => setConfirm({ type: 'role', user: u, newRole: 'organisation' })} className="w-full text-left px-3 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50">
                Promote to organisation
              </button>
            )}
            {u.role === 'organisation' && (
              <button onClick={() => setConfirm({ type: 'role', user: u, newRole: 'user' })} className="w-full text-left px-3 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50">
                Change role to user
              </button>
            )}
            <div className="border-t border-gray-100 my-1" />
            <button onClick={() => navigate(`/admin/profiles/${u.id}`)} className="w-full text-left px-3 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50">
              Edit profile
            </button>
            <button onClick={() => setResetPwUser(u)} className="w-full text-left px-3 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50">
              Reset password
            </button>
            <div className="border-t border-gray-100 my-1" />
            <button onClick={() => setConfirm({ type: 'suspend', user: u })} className="w-full text-left px-3 py-2 text-[12.5px] text-gray-700 hover:bg-gray-50">
              {u.is_active === false ? 'Unsuspend' : 'Suspend'}
            </button>
            <button onClick={() => setConfirm({ type: 'delete', user: u })} className="w-full text-left px-3 py-2 text-[12.5px] text-red-600 hover:bg-red-50">
              Delete account
            </button>
          </div>,
          document.body
        );
      })()}
    </div>
  );
}
