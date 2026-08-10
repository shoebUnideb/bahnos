import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts';
import { useApiList, useApi } from '../../hooks/useApi';
import { usersApi } from '../../api/users';
import apiClient from '../../api/apiClient';
import PageHeader from '../../components/ui/PageHeader';

// ── Types ────────────────────────────────────────────────────────────────────

interface AdminStats {
  content:     { posts: number; resources: number };
  engagement:  { active_users_7d: number; total_pending_actions: number };
  recent_signups: { id: number; username: string; first_name: string; last_name: string; email: string; role: string; is_approved: boolean; is_active: boolean; date_joined: string; profile_picture: string | null }[];
  user_growth: { date: string; count: number }[];
  recent_activity: { id: number; action: string; target_type: string; target_id: number | null; detail: Record<string, unknown>; actor_name: string; created_at: string }[];
  flagged_posts: { id: number; content: string; author_name: string; flag_count: number; created_at: string }[];
}

interface ServiceStatus { key: string; label: string; status: 'ok' | 'degraded' | 'down' }

// ── Helpers ──────────────────────────────────────────────────────────────────

function relDate(iso: string) {
  const diff  = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 60)  return `${mins}m ago`;
  if (hours < 24)  return `${hours}h ago`;
  if (days  < 30)  return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionHead({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-1.5">
      <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest">{title}</p>
      {action}
    </div>
  );
}

function TblHead({ cols, headers }: { cols: string; headers: string[] }) {
  return (
    <div className={`grid ${cols} border-b border-gray-200 bg-gray-50`}>
      {headers.map(h => (
        <span key={h} className="px-3 py-2 text-[11px] font-semibold text-gray-500 uppercase tracking-wide">{h}</span>
      ))}
    </div>
  );
}

function TblSkeleton({ cols, n = 4 }: { cols: string; n?: number }) {
  return (
    <>
      {[...Array(n)].map((_, i) => (
        <div key={i} className={`grid ${cols} border-b border-gray-100 last:border-0 animate-pulse`}>
          {cols.split(' ').map((_, j) => (
            <div key={j} className="px-3 py-2.5">
              <div className="h-3 bg-gray-100 rounded w-3/4" />
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

function SystemStatus() {
  const [services, setServices] = useState<ServiceStatus[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiClient.get<{ services: ServiceStatus[]; checked_at: string }>('/api/admin/system-status/');
      setServices(data.services);
      setCheckedAt(data.checked_at);
    } catch { /* admin only */ } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  if (services.length === 0) return null;

  return (
    <div className="flex items-center gap-4 text-[12px] text-gray-500 border border-gray-200 rounded-sm px-3 py-2 bg-white">
      <span className="font-semibold text-gray-700">System</span>
      <span className="text-gray-300">|</span>
      {services.map((s, i) => (
        <span key={s.key}>
          {s.label}{' '}
          <span className={s.status === 'ok' ? 'text-gray-400' : s.status === 'down' ? 'text-red-600 font-semibold' : 'text-amber-600 font-semibold'}>
            {s.status}
          </span>
          {i < services.length - 1 && <span className="text-gray-300 ml-4">·</span>}
        </span>
      ))}
      {checkedAt && <span className="text-gray-400 ml-auto">checked {relDate(checkedAt)}</span>}
      <button onClick={refresh} disabled={loading} className="text-gray-400 hover:text-gray-600 disabled:opacity-40">
        <RefreshCw size={11} className={loading ? 'animate-spin' : ''} />
      </button>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { data: users }       = useApiList(usersApi.list);
  const { data: stats, refetch: refetchStats } = useApi<AdminStats>(
    () => apiClient.get('/api/admin/stats/'), [],
  );

  const platformUsers  = users.filter(u => u.role === 'user');
  const orgs           = users.filter(u => u.role === 'organisation');
  const pendingOrgs    = orgs.filter(u => !u.is_approved);

  const [approving, setApproving] = useState<number | null>(null);

  const handleApprove = async (id: number) => {
    setApproving(id);
    try {
      await apiClient.initCsrf();
      await usersApi.update(id, { is_approved: true });
      refetchStats();
    } finally { setApproving(null); }
  };

  const eng = stats?.engagement;

  // Stats rows data
  const platformStats = [
    { label: 'Users',             value: platformUsers.length },
    { label: 'Organisations',     value: orgs.length          },
    { label: 'Posts',             value: stats?.content.posts       ?? '—' },
    { label: 'Active users (7d)', value: stats?.engagement.active_users_7d ?? '—' },
  ];

  const contentStats = [
    { label: 'Feed posts',   value: stats?.content.posts       ?? '—' },
    { label: 'Resources',    value: stats?.content.resources   ?? '—' },
  ];

  const engStats = [
    { label: 'Active users (7d)',     value: eng?.active_users_7d       ?? '—' },
    { label: 'Pending requests',      value: eng?.total_pending_actions ?? '—' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Admin Dashboard"
        subtitle="Platform-wide overview"
        actions={
          <Link to="/admin/users"
            className="px-3 py-1.5 border border-gray-300 text-[13px] text-gray-700 hover:bg-gray-50 rounded-sm transition-colors">
            Manage users
          </Link>
        }
      />

      <SystemStatus />

      {/* ── Stats tables ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <SectionHead title="Platform" />
          <div className="border border-gray-200 rounded-sm overflow-hidden">
            <table className="w-full text-[13px]">
              <tbody>
                {platformStats.map((s, i) => (
                  <tr key={s.label} className={`${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} border-b border-gray-100 last:border-0`}>
                    <td className="px-3 py-2 text-gray-500">{s.label}</td>
                    <td className="px-3 py-2 text-gray-900 font-semibold tabular-nums text-right">{s.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <SectionHead title="Content" />
            <div className="border border-gray-200 rounded-sm overflow-hidden">
              <table className="w-full text-[13px]">
                <tbody>
                  {contentStats.map((s, i) => (
                    <tr key={s.label} className={`${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} border-b border-gray-100 last:border-0`}>
                      <td className="px-3 py-2 text-gray-500">{s.label}</td>
                      <td className="px-3 py-2 text-gray-900 font-semibold tabular-nums text-right">{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <SectionHead title="Engagement — last 7 days" />
            <div className="border border-gray-200 rounded-sm overflow-hidden">
              <table className="w-full text-[13px]">
                <tbody>
                  {engStats.map((s, i) => (
                    <tr key={s.label} className={`${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} border-b border-gray-100 last:border-0`}>
                      <td className="px-3 py-2 text-gray-500">{s.label}</td>
                      <td className="px-3 py-2 text-gray-900 font-semibold tabular-nums text-right">{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* ── User growth chart ───────────────────────────────────────────────── */}
      <div>
        <SectionHead title="User growth — last 30 days" />
        <div className="border border-gray-200 rounded-sm bg-white p-3">
          {!stats ? (
            <div className="h-24 bg-gray-50 animate-pulse rounded" />
          ) : (
            <ResponsiveContainer width="100%" height={100}>
              <AreaChart data={stats.user_growth} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
                <defs>
                  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#374151" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#374151" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} interval={4} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, border: '1px solid #e5e7eb', boxShadow: 'none', borderRadius: 2, padding: '4px 10px' }}
                  labelStyle={{ color: '#6b7280', fontWeight: 600 }}
                  formatter={(v) => [v, 'Signups']}
                />
                <Area type="monotone" dataKey="count" stroke="#374151" strokeWidth={1.5}
                  fill="url(#g)" dot={false} activeDot={{ r: 3, fill: '#374151' }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Main layout ─────────────────────────────────────────────────────── */}
      <div className="grid lg:grid-cols-3 gap-5">

        {/* Left column — tables */}
        <div className="lg:col-span-2 space-y-5">

          {/* Recent signups */}
          <div>
            <SectionHead title="Recent signups"
              action={<Link to="/admin/users" className="text-[12px] text-gray-500 hover:text-gray-800">View all <ArrowRight size={10} className="inline" /></Link>}
            />
            <div className="overflow-x-auto">
            <div className="border border-gray-200 rounded-sm overflow-hidden min-w-[400px]">
              <TblHead cols="grid-cols-[1fr_70px_80px_70px]" headers={['Name', 'Role', 'Joined', '']} />
              {!stats ? (
                <TblSkeleton cols="grid-cols-[1fr_70px_80px_70px]" n={5} />
              ) : stats.recent_signups.length === 0 ? (
                <div className="px-3 py-5 text-[13px] text-gray-400 text-center">No users yet.</div>
              ) : (
                stats.recent_signups.map((u, i) => {
                  const name = [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username;
                  const needsApproval = u.role === 'organisation' && !u.is_approved;
                  return (
                    <div key={u.id}
                      className={`grid grid-cols-[1fr_70px_80px_70px] hover:bg-gray-50 transition-colors ${i < stats.recent_signups.length - 1 ? 'border-b border-gray-100' : ''}`}>
                      <div className="px-3 py-2.5">
                        <p className="text-[13px] text-gray-800 truncate">{name}</p>
                        <p className="text-[11px] text-gray-400 truncate">{u.email}</p>
                      </div>
                      <div className="px-3 py-2.5 flex items-center">
                        <span className="text-[12.5px] text-gray-600 capitalize">{u.role}</span>
                      </div>
                      <div className="px-3 py-2.5 flex items-center">
                        <span className="text-[12px] text-gray-500">{relDate(u.date_joined)}</span>
                      </div>
                      <div className="px-3 py-2.5 flex items-center justify-end">
                        {needsApproval ? (
                          <button onClick={() => handleApprove(u.id)} disabled={approving === u.id}
                            className="text-[12px] text-blue-600 hover:underline disabled:opacity-50">
                            {approving === u.id ? '…' : 'Approve'}
                          </button>
                        ) : (
                          <button onClick={() => navigate('/admin/users')}
                            className="text-[12px] text-gray-500 hover:text-gray-800">
                            View
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            </div>
          </div>

          {/* Flagged posts */}
          {(stats?.flagged_posts ?? []).length > 0 && (
            <div>
              <SectionHead
                title={`Flagged posts (${stats!.flagged_posts.length})`}
                action={<Link to="/feed" className="text-[12px] text-gray-500 hover:text-gray-800">Go to feed <ArrowRight size={10} className="inline" /></Link>}
              />
              <div className="overflow-x-auto">
              <div className="border border-gray-200 rounded-sm overflow-hidden min-w-[380px]">
                <TblHead cols="grid-cols-[1fr_120px_50px_70px]" headers={['Content', 'Author', 'Flags', 'Posted']} />
                {stats!.flagged_posts.map((fp, i) => (
                  <div key={fp.id}
                    className={`grid grid-cols-[1fr_120px_50px_70px] hover:bg-gray-50 transition-colors ${i < stats!.flagged_posts.length - 1 ? 'border-b border-gray-100' : ''}`}>
                    <div className="px-3 py-2.5 text-[12.5px] text-gray-700 truncate">{fp.content}</div>
                    <div className="px-3 py-2.5 text-[12px] text-gray-500 truncate">{fp.author_name}</div>
                    <div className="px-3 py-2.5 text-[13px] text-gray-800 tabular-nums">{fp.flag_count}</div>
                    <div className="px-3 py-2.5 text-[12px] text-gray-500">{relDate(fp.created_at)}</div>
                  </div>
                ))}
              </div>
              </div>
            </div>
          )}

        </div>

        {/* Right column */}
        <div className="space-y-5">

          {/* Pending requests */}
          <div>
            <SectionHead title={`Pending requests${stats ? ` (${stats.engagement.total_pending_actions})` : ''}`} />
            <div className="border border-gray-200 rounded-sm overflow-hidden">
              {!stats ? (
                <TblSkeleton cols="grid-cols-1" n={3} />
              ) : pendingOrgs.length === 0 ? (
                <div className="px-3 py-5 text-[13px] text-gray-400 text-center">No pending actions.</div>
              ) : (
                <>
                  {pendingOrgs.length > 0 && (
                    <>
                      <div className="px-3 py-1.5 text-[10.5px] font-semibold text-gray-400 uppercase tracking-wide bg-gray-50 border-b border-gray-100">
                        Organisation approvals
                      </div>
                      {pendingOrgs.slice(0, 3).map((u, i) => (
                        <div key={u.id}
                          className={`flex items-center justify-between px-3 py-2.5 ${i < Math.min(pendingOrgs.length, 3) - 1 ? 'border-b border-gray-100' : ''}`}>
                          <p className="text-[12.5px] text-gray-800 truncate">
                            {u.first_name ? `${u.first_name} ${u.last_name ?? ''}` : u.username}
                          </p>
                          <button onClick={() => handleApprove(u.id)} disabled={approving === u.id}
                            className="text-[12px] text-blue-600 hover:underline disabled:opacity-50 shrink-0 ml-3">
                            {approving === u.id ? '…' : 'Approve'}
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Quick links */}
          <div>
            <SectionHead title="Quick links" />
            <div className="border border-gray-200 rounded-sm overflow-hidden">
              {[
                { label: 'Manage users',    to: '/admin/users'      },
                { label: 'Audit log',       to: '/admin/audit-log'  },
                { label: 'Feed',            to: '/feed'             },
              ].map((a, i, arr) => (
                <Link key={a.label} to={a.to}
                  className={`flex items-center justify-between px-3 py-2.5 text-[13px] text-gray-700 hover:bg-gray-50 transition-colors ${i < arr.length - 1 ? 'border-b border-gray-100' : ''}`}>
                  {a.label}
                  <ArrowRight size={11} className="text-gray-400" />
                </Link>
              ))}
            </div>
          </div>

          {/* Recent activity */}
          <div>
            <SectionHead title="Recent activity"
              action={<Link to="/admin/audit-log" className="text-[12px] text-gray-500 hover:text-gray-800">Full log <ArrowRight size={10} className="inline" /></Link>}
            />
            <div className="border border-gray-200 rounded-sm overflow-hidden">
              {!stats ? (
                <TblSkeleton cols="grid-cols-1" n={4} />
              ) : (stats.recent_activity ?? []).length === 0 ? (
                <div className="px-3 py-5 text-[13px] text-gray-400 text-center">No admin actions yet.</div>
              ) : (
                (stats.recent_activity ?? []).map((a, i, arr) => (
                  <div key={a.id}
                    className={`px-3 py-2.5 hover:bg-gray-50 transition-colors ${i < arr.length - 1 ? 'border-b border-gray-100' : ''}`}>
                    <p className="text-[12.5px] text-gray-800 truncate">
                      {a.actor_name}
                      <span className="text-gray-400 font-normal"> {a.action.replace(/_/g, ' ')} </span>
                      {a.target_type}{a.target_id ? ` #${a.target_id}` : ''}
                    </p>
                    <p className="text-[11px] text-gray-400">{relDate(a.created_at)}</p>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
