import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, LayoutGrid, Loader2,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApi, useApiList } from '../../hooks/useApi';
import { feedApi } from '../../api/feed';
import apiClient from '../../api/apiClient';
import { relativeTime } from '../../utils/time';
import Avatar from '../../components/ui/Avatar';
import CalendarCard from '../../components/ui/CalendarCard';
import type { FeedPost, OppApplication, OppAppStatus } from '../../types';

// ── Local types ───────────────────────────────────────────────────────────────

interface NotifItem {
  id: number;
  type: string;
  title: string;
  body: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function stripHtml(html: string) {
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function SectionCard({
  title,
  children,
  className = '',
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`w-full bg-white border border-gray-200 rounded-xl overflow-hidden min-w-0 ${className}`}>
      <div className="px-4 py-3 border-b border-gray-100 min-w-0">
        <p className="text-[13px] font-bold text-gray-900 truncate">{title}</p>
      </div>
      <div className="p-4 min-w-0">{children}</div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="py-8 text-center text-gray-400 text-[12px]">{message}</div>
  );
}

// ── Application status badge ──────────────────────────────────────────────────

function AppStatusBadge({ status }: { status: OppAppStatus }) {
  const colors: Record<OppAppStatus, string> = {
    pending:     'bg-yellow-50 text-yellow-600',
    shortlisted: 'bg-blue-50 text-blue-600',
    accepted:    'bg-green-50 text-green-600',
    rejected:    'bg-red-50 text-red-500',
  };
  const labels: Record<OppAppStatus, string> = {
    pending:     'Pending',
    shortlisted: 'Shortlisted',
    accepted:    'Accepted',
    rejected:    'Rejected',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${colors[status]}`}>
      {labels[status]}
    </span>
  );
}

// ── KPI Card ──────────────────────────────────────────────────────────────────

function KpiCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-start gap-3 min-w-0 overflow-hidden">
      <div className="w-9 h-9 rounded-lg bg-primary-50 flex items-center justify-center shrink-0 text-primary-500">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[22px] font-bold text-gray-900 leading-none">{value}</p>
        <p className="text-[11.5px] text-gray-500 mt-0.5 truncate">{label}</p>
        {sub && <p className="text-[10.5px] text-gray-400 mt-0.5 truncate">{sub}</p>}
      </div>
    </div>
  );
}

// ── Applications panel ────────────────────────────────────────────────────────

function ApplicationsPanel({ posts }: { posts: FeedPost[] }) {
  const navigate = useNavigate();
  const [selectedPost, setSelectedPost] = useState<FeedPost | null>(null);
  const { data: applications, loading } = useApi<OppApplication[]>(
    () =>
      selectedPost
        ? feedApi.getApplications(selectedPost.id)
        : Promise.resolve([]),
    [selectedPost?.id],
  );

  const oppPosts = posts.filter(p => p.post_type === 'opportunity');

  return (
    <SectionCard title="Opportunity Applications">
      {oppPosts.length === 0 ? (
        <EmptyState message="No opportunity posts yet." />
      ) : (
        <div className="space-y-3">
          {/* Post selector */}
          <div>
            <label className="block text-[11.5px] font-semibold text-gray-500 mb-1">
              Select a posting
            </label>
            <select
              value={selectedPost?.id ?? ''}
              onChange={e => {
                const found = oppPosts.find(p => p.id === Number(e.target.value));
                setSelectedPost(found ?? null);
              }}
              className="w-full px-3 py-2 text-[12px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
            >
              <option value="">Choose a posting…</option>
              {oppPosts.map(p => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.opp_application_count ?? 0} applicants)
                </option>
              ))}
            </select>
          </div>

          {/* Applications list */}
          {selectedPost && (
            <div className="border border-gray-100 rounded-lg overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center py-8 gap-2 text-gray-400">
                  <Loader2 size={16} className="animate-spin" />
                  <span className="text-[12px]">Loading applications…</span>
                </div>
              ) : !applications || applications.length === 0 ? (
                <EmptyState message="No applications for this posting yet." />
              ) : (
                <table className="min-w-full text-[11.5px]">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="text-left px-4 py-2.5 font-semibold text-gray-500">Applicant</th>
                      <th className="text-center px-3 py-2.5 font-semibold text-gray-500">Status</th>
                      <th className="text-right px-4 py-2.5 font-semibold text-gray-500">Applied</th>
                      <th className="text-center px-3 py-2.5 font-semibold text-gray-500">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map(app => (
                      <tr key={app.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <Avatar name={`${app.applicant.first_name} ${app.applicant.last_name}`} size="xs" />
                            <div>
                              <p className="font-medium text-gray-800 truncate max-w-[130px]">
                                {app.applicant.first_name} {app.applicant.last_name}
                              </p>
                              <p className="text-[10px] text-gray-400 truncate">@{app.applicant.username}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <AppStatusBadge status={app.status} />
                        </td>
                        <td className="px-4 py-2.5 text-right text-gray-400">
                          {relativeTime(app.created_at)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <button
                            onClick={() => navigate(`/feed/${selectedPost.id}`)}
                            className="text-[11px] font-medium text-primary-600 hover:underline"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function OrganisationDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: notifsData } = useApi<{ results: NotifItem[]; unread: number }>(
    () => apiClient.get('/api/notifications/'),
  );
  const { data: myPosts, loading: postsLoading } = useApiList<FeedPost>(
    () => feedApi.list(),
  );

  // Own posts only (authored by this user)
  const ownPosts = myPosts.filter(p => p.author.id === user?.id);
  const totalApplications = ownPosts.reduce(
    (sum, p) => sum + (p.opp_application_count ?? 0),
    0,
  );
  const recentActivity = notifsData?.results?.slice(0, 8) ?? [];

  if (user?.role !== 'organisation') {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-[13px] text-red-700 font-medium">
        Access denied. This page is for organisation accounts only.
      </div>
    );
  }

  return (
    <>
      {/* ── Stats strip ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 mb-5">
        <KpiCard
          label="My posts"
          value={ownPosts.length}
          sub="published on the feed"
          icon={<LayoutGrid size={16} />}
        />
        <KpiCard
          label="Total applications"
          value={totalApplications}
          sub="across all opportunity posts"
          icon={<Users size={16} />}
        />
        <KpiCard
          label="Unread notifications"
          value={notifsData?.unread ?? 0}
          icon={<Bell size={16} />}
        />
      </div>

      {/* ── Main content ──────────────────────────────────────────────── */}
      <div className="space-y-5">

        {/* Applications panel */}
        {postsLoading ? (
          <div className="flex items-center justify-center py-12 gap-2 text-gray-400">
            <Loader2 size={18} className="animate-spin" />
            <span className="text-[13px]">Loading posts…</span>
          </div>
        ) : (
          <ApplicationsPanel posts={ownPosts} />
        )}

        {/* Feed posts overview */}
        <SectionCard title="My Feed Posts">
          {ownPosts.length === 0 ? (
            <EmptyState message="You haven't published any posts yet." />
          ) : (
            <div className="divide-y divide-gray-50">
              {ownPosts.map(post => (
                <button
                  key={post.id}
                  onClick={() => navigate(`/feed/${post.id}`)}
                  className="w-full flex items-start gap-3 py-3 hover:bg-gray-50/50 transition-colors text-left"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[13px] font-semibold text-gray-800 truncate">{post.title}</p>
                      {post.post_type === 'opportunity' && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-indigo-50 text-indigo-500 uppercase tracking-wide">
                          Opportunity
                        </span>
                      )}
                      {post.is_pinned && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-amber-50 text-amber-500 uppercase tracking-wide">
                          Pinned
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-gray-500 line-clamp-1 mt-0.5">
                      {stripHtml(post.body)}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      {relativeTime(post.created_at)}
                      {post.post_type === 'opportunity' && post.opp_application_count != null && (
                        <> &middot; {post.opp_application_count} applicant{post.opp_application_count !== 1 ? 's' : ''}</>
                      )}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Row: Calendar + Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <CalendarCard />

          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2 shrink-0">
              <Bell size={14} className="text-gray-500" />
              <p className="text-[13px] font-bold text-gray-900">Recent Activity</p>
              <span className="text-[11px] text-gray-400 ml-auto">Last 8</span>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
              {recentActivity.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <Bell size={18} className="text-gray-200 mx-auto mb-2" />
                  <p className="text-[12px] text-gray-400">No recent activity</p>
                </div>
              ) : (
                recentActivity.map(item => {
                  const body = item.body ? stripHtml(item.body) : '';
                  return (
                    <button
                      key={item.id}
                      onClick={() => item.link && navigate(item.link)}
                      className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${!item.is_read ? 'bg-primary-50/30' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[12.5px] font-semibold text-gray-800 leading-snug line-clamp-1 flex-1">
                          {item.title}
                        </p>
                        {!item.is_read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-primary-500 shrink-0 mt-1.5" />
                        )}
                      </div>
                      {body && (
                        <p className="text-[11.5px] text-gray-500 line-clamp-1 mt-0.5">{body}</p>
                      )}
                      <p className="text-[11px] text-gray-400 mt-0.5">{relativeTime(item.created_at)}</p>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

      </div>
    </>
  );
}
