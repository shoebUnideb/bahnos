import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Briefcase, Calendar, Mail, ChevronDown,
  Clock, CheckCircle2, XCircle, Eye, Users,
  FileText, AlertCircle, List, LayoutDashboard,
} from 'lucide-react';
import { feedApi } from '../../../api/feed';
import { useToast } from '../../../context/ToastContext';
import type { FeedPost, OppApplication, OppAppStatus, OppAnswer } from '../../../types';

type ViewMode = 'board' | 'list';
type FilterStatus = 'all' | OppAppStatus;

const STATUS_CONFIG: Record<OppAppStatus, {
  label: string; badge: string;
  header: string; headerText: string;
  countBg: string; countText: string;
  dropBg: string; dropBorder: string;
}> = {
  pending: {
    label: 'Pending',
    badge: 'bg-gray-100 text-gray-600 border-gray-200',
    header: 'bg-gray-100', headerText: 'text-gray-700',
    countBg: 'bg-white', countText: 'text-gray-600',
    dropBg: 'bg-gray-50', dropBorder: 'border-gray-300',
  },
  shortlisted: {
    label: 'Shortlisted',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    header: 'bg-amber-50', headerText: 'text-amber-700',
    countBg: 'bg-amber-100', countText: 'text-amber-700',
    dropBg: 'bg-amber-50', dropBorder: 'border-amber-300',
  },
  accepted: {
    label: 'Accepted',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    header: 'bg-emerald-50', headerText: 'text-emerald-700',
    countBg: 'bg-emerald-100', countText: 'text-emerald-700',
    dropBg: 'bg-emerald-50', dropBorder: 'border-emerald-300',
  },
  rejected: {
    label: 'Rejected',
    badge: 'bg-red-50 text-red-600 border-red-200',
    header: 'bg-red-50', headerText: 'text-red-600',
    countBg: 'bg-red-100', countText: 'text-red-600',
    dropBg: 'bg-red-50', dropBorder: 'border-red-300',
  },
};

const COLUMN_ORDER: OppAppStatus[] = ['pending', 'shortlisted', 'accepted', 'rejected'];

const COLUMN_ICONS: Record<OppAppStatus, React.ReactNode> = {
  pending:     <AlertCircle size={13} />,
  shortlisted: <Eye size={13} />,
  accepted:    <CheckCircle2 size={13} />,
  rejected:    <XCircle size={13} />,
};

const NEXT_STATUSES: Record<OppAppStatus, OppAppStatus[]> = {
  pending:     ['shortlisted', 'accepted', 'rejected'],
  shortlisted: ['accepted', 'rejected', 'pending'],
  accepted:    ['rejected', 'pending'],
  rejected:    ['pending', 'shortlisted'],
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ── Kanban card ─────────────────────────────────────────────────
function KanbanCard({
  app, fields: _fields, isDragging, onDragStart, onDragEnd, onStatusChange,
}: {
  app: OppApplication;
  fields: { id: number; label: string }[];
  isDragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onStatusChange: (s: OppAppStatus) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const cfg = STATUS_CONFIG[app.status];
  const name = [app.applicant.first_name, app.applicant.last_name].filter(Boolean).join(' ') || app.applicant.username;

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`bg-white border border-gray-200 rounded-xl p-3 cursor-grab active:cursor-grabbing select-none transition-all ${
        isDragging ? 'opacity-40 scale-95 shadow-none' : 'hover:border-gray-300 hover:shadow-sm'
      }`}
    >
      {/* Avatar + name row */}
      <div className="flex items-center gap-2 mb-2">
        {app.applicant.profile_picture ? (
          <img src={app.applicant.profile_picture as string} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0" />
        ) : (
          <div className="w-8 h-8 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-[#64748b] text-[12px] font-bold shrink-0">
            {(app.applicant.first_name?.[0] ?? app.applicant.username?.[0] ?? '?').toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#0f172a] truncate">{name}</p>
          <p className="flex items-center gap-1 text-[11px] text-[#94a3b8]">
            <Clock size={10} />{timeAgo(app.created_at)}
          </p>
        </div>
      </div>

      {/* First answer preview */}
      {app.answers.length > 0 && (
        <p className="text-[12px] text-[#64748b] line-clamp-2 mb-2 leading-relaxed">
          {String(app.answers[0].value)}
        </p>
      )}

      {/* Email */}
      <p className="flex items-center gap-1 text-[11px] text-[#94a3b8] mb-3 truncate">
        <Mail size={10} />{app.applicant.email}
      </p>

      {/* Status + move */}
      <div className="flex items-center justify-between">
        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${cfg.badge}`}>
          {cfg.label}
        </span>
        <div className="relative">
          <button
            onClick={e => { e.stopPropagation(); setMenuOpen(v => !v); }}
            className="flex items-center gap-0.5 text-[11.5px] font-medium text-[#64748b] hover:text-[#1e293b] transition-colors px-2 py-1 rounded-lg hover:bg-gray-100"
          >
            Move <ChevronDown size={11} />
          </button>
          {menuOpen && (
            <div
              className="absolute right-0 bottom-full mb-1 w-36 bg-white border border-gray-200 rounded-xl shadow-lg z-30 py-1"
              onMouseLeave={() => setMenuOpen(false)}
            >
              {NEXT_STATUSES[app.status].map(s => (
                <button
                  key={s}
                  onClick={() => { setMenuOpen(false); onStatusChange(s); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-[#1e293b] hover:bg-gray-50 transition-colors"
                >
                  <span className={`w-2 h-2 rounded-full border ${STATUS_CONFIG[s].badge}`} />
                  {STATUS_CONFIG[s].label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── List card ───────────────────────────────────────────────────
function ListCard({
  app, fields, onStatusChange,
}: {
  app: OppApplication;
  fields: { id: number; label: string }[];
  onStatusChange: (s: OppAppStatus) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const cfg = STATUS_CONFIG[app.status];
  const name = [app.applicant.first_name, app.applicant.last_name].filter(Boolean).join(' ') || app.applicant.username;
  const fieldMap = Object.fromEntries(fields.map(f => [f.id, f.label]));

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 flex items-start gap-4">
        {app.applicant.profile_picture ? (
          <img src={app.applicant.profile_picture as string} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
        ) : (
          <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-[#64748b] text-[13px] font-bold shrink-0">
            {(app.applicant.first_name?.[0] ?? app.applicant.username?.[0] ?? '?').toUpperCase()}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[14px] font-semibold text-[#0f172a]">{name}</span>
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${cfg.badge}`}>{cfg.label}</span>
          </div>
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            <span className="flex items-center gap-1 text-[12px] text-[#64748b]"><Mail size={11} />{app.applicant.email}</span>
            <span className="flex items-center gap-1 text-[12px] text-[#94a3b8]"><Clock size={11} />{timeAgo(app.created_at)}</span>
          </div>
          {app.answers.length > 0 && (
            <p className="mt-2 text-[12.5px] text-[#475569] line-clamp-2">{String(app.answers[0].value)}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setExpanded(v => !v)}
            className="px-3 py-1.5 rounded-lg border border-gray-200 text-[12px] font-medium text-[#64748b] hover:bg-gray-50 transition-colors"
          >
            {expanded ? 'Collapse' : 'View'}
          </button>
          <div className="relative">
            <button
              onClick={() => setMenuOpen(v => !v)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0f172a] text-white text-[12px] font-semibold hover:bg-[#1e293b] transition-colors"
            >
              Update <ChevronDown size={12} />
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-1 w-40 bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-1" onMouseLeave={() => setMenuOpen(false)}>
                {NEXT_STATUSES[app.status].map(s => (
                  <button key={s} onClick={() => { setMenuOpen(false); onStatusChange(s); }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] text-[#1e293b] hover:bg-gray-50 transition-colors"
                  >
                    <span className={`w-2 h-2 rounded-full border ${STATUS_CONFIG[s].badge}`} />
                    {STATUS_CONFIG[s].label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      {expanded && app.answers.length > 0 && (
        <div className="border-t border-gray-100 px-5 py-4 space-y-4 bg-[#f8fafc]">
          {app.answers.map((ans: OppAnswer, i) => (
            <div key={i}>
              <p className="text-[11.5px] font-semibold text-[#64748b] uppercase tracking-wide mb-1">
                {fieldMap[ans.field_id] ?? `Question ${i + 1}`}
              </p>
              <p className="text-[13px] text-[#1e293b] leading-relaxed whitespace-pre-wrap">{String(ans.value)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────
export default function NgoApplicationsPage() {
  const { postId } = useParams<{ postId: string }>();
  const toast = useToast();

  const [post,         setPost]         = useState<FeedPost | null>(null);
  const [applications, setApplications] = useState<OppApplication[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [view,         setView]         = useState<ViewMode>('board');
  const [filter,       setFilter]       = useState<FilterStatus>('all');
  const [draggingId,   setDraggingId]   = useState<number | null>(null);
  const [overColumn,   setOverColumn]   = useState<OppAppStatus | null>(null);

  useEffect(() => {
    if (!postId) return;
    const id = Number(postId);
    setLoading(true);
    Promise.all([feedApi.detail(id), feedApi.getApplications(id)])
      .then(([p, apps]) => { setPost(p as FeedPost); setApplications(apps as OppApplication[]); })
      .catch(() => toast.error('Could not load applications'))
      .finally(() => setLoading(false));
  }, [postId, toast]);

  const handleStatusChange = async (appId: number, status: OppAppStatus) => {
    if (!postId) return;
    try {
      const updated = await feedApi.updateAppStatus(Number(postId), appId, status);
      setApplications(prev => prev.map(a => a.id === appId ? updated as OppApplication : a));
      toast.success(`Moved to ${STATUS_CONFIG[status].label}`);
    } catch {
      toast.error('Failed to update status');
    }
  };

  const counts = useMemo(() => ({
    all:         applications.length,
    pending:     applications.filter(a => a.status === 'pending').length,
    shortlisted: applications.filter(a => a.status === 'shortlisted').length,
    accepted:    applications.filter(a => a.status === 'accepted').length,
    rejected:    applications.filter(a => a.status === 'rejected').length,
  }), [applications]);

  const fields = post?.opp_fields?.map(f => ({ id: f.id, label: f.label })) ?? [];

  const filteredList = useMemo(() =>
    filter === 'all' ? applications : applications.filter(a => a.status === filter),
    [applications, filter]
  );

  if (loading) {
    return (
      <div className="-m-3 md:-m-5 bg-white min-h-screen">
        <div className="px-6 py-5 animate-pulse space-y-4">
          <div className="h-3 w-32 bg-gray-200 rounded" />
          <div className="h-20 bg-gray-100 border border-gray-200 rounded-xl" />
          <div className="grid grid-cols-4 gap-3">
            {[1,2,3,4].map(i => <div key={i} className="h-64 bg-gray-100 border border-gray-200 rounded-xl" />)}
          </div>
        </div>
      </div>
    );
  }

  const FILTER_TABS: { key: FilterStatus; label: string }[] = [
    { key: 'all',         label: 'All' },
    { key: 'pending',     label: 'Pending' },
    { key: 'shortlisted', label: 'Shortlisted' },
    { key: 'accepted',    label: 'Accepted' },
    { key: 'rejected',    label: 'Rejected' },
  ];

  return (
    <div className="-m-3 md:-m-5 bg-white min-h-screen">

      {/* Back nav */}
      <div className="px-6 pt-4 pb-3">
        <Link to="/feed" className="inline-flex items-center gap-1.5 text-[12.5px] text-[#64748b] hover:text-[#1e293b] transition-colors">
          <ArrowLeft size={13} />Back to feed
        </Link>
      </div>

      {/* ── Posting header ─────────────────────────── */}
      {post && (
        <div className="px-6 mb-4">
          <div className="bg-white border border-gray-200 rounded-xl px-5 py-4 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-[#f1f5f9] border border-gray-200 flex items-center justify-center shrink-0">
              <Briefcase size={18} className="text-[#64748b]" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-[16px] font-bold text-[#0f172a]">{post.title}</h1>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                <span className="flex items-center gap-1 text-[12px] text-[#64748b]">
                  <FileText size={11} className="text-[#94a3b8]" />
                  {(post.opp_fields ?? []).length} question{(post.opp_fields ?? []).length !== 1 ? 's' : ''}
                </span>
                {post.opp_deadline && (
                  <span className="flex items-center gap-1 text-[12px] text-[#64748b]">
                    <Calendar size={11} className="text-[#94a3b8]" />
                    Deadline: {new Date(post.opp_deadline + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                )}
              </div>
            </div>
            {/* View toggle */}
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg shrink-0">
              <button
                onClick={() => setView('board')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors ${
                  view === 'board' ? 'bg-white text-[#0f172a] shadow-sm' : 'text-[#64748b] hover:text-[#1e293b]'
                }`}
              >
                <LayoutDashboard size={13} /> Board
              </button>
              <button
                onClick={() => setView('list')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors ${
                  view === 'list' ? 'bg-white text-[#0f172a] shadow-sm' : 'text-[#64748b] hover:text-[#1e293b]'
                }`}
              >
                <List size={13} /> List
              </button>
            </div>
            {/* Total */}
            <div className="shrink-0 text-right">
              <p className="text-[22px] font-bold text-[#0f172a]">{counts.all}</p>
              <p className="text-[11px] text-[#94a3b8]">applicant{counts.all !== 1 ? 's' : ''}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Board view ────────────────────────────── */}
      {view === 'board' && (
        <div className="px-6 pb-12">
          <div className="grid grid-cols-4 gap-3">
            {COLUMN_ORDER.map(status => {
              const cfg      = STATUS_CONFIG[status];
              const colApps  = applications.filter(a => a.status === status);
              const isOver   = overColumn === status;

              return (
                <div
                  key={status}
                  onDragOver={e => { e.preventDefault(); setOverColumn(status); }}
                  onDragLeave={() => setOverColumn(null)}
                  onDrop={() => {
                    if (draggingId !== null) {
                      const app = applications.find(a => a.id === draggingId);
                      if (app && app.status !== status) handleStatusChange(draggingId, status);
                    }
                    setDraggingId(null);
                    setOverColumn(null);
                  }}
                  className={`min-h-[440px] rounded-xl border-2 transition-colors ${
                    isOver
                      ? `${cfg.dropBg} border-dashed ${cfg.dropBorder}`
                      : 'border-transparent'
                  }`}
                >
                  {/* Column header */}
                  <div className={`flex items-center justify-between px-3 py-2.5 rounded-xl mb-2 ${cfg.header}`}>
                    <div className={`flex items-center gap-1.5 ${cfg.headerText}`}>
                      {COLUMN_ICONS[status]}
                      <span className="text-[12.5px] font-semibold">{cfg.label}</span>
                    </div>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${cfg.countBg} ${cfg.countText}`}>
                      {colApps.length}
                    </span>
                  </div>

                  {/* Cards */}
                  <div className="space-y-2">
                    {colApps.map(app => (
                      <KanbanCard
                        key={app.id}
                        app={app}
                        fields={fields}
                        isDragging={draggingId === app.id}
                        onDragStart={() => setDraggingId(app.id)}
                        onDragEnd={() => { setDraggingId(null); setOverColumn(null); }}
                        onStatusChange={s => handleStatusChange(app.id, s)}
                      />
                    ))}
                    {colApps.length === 0 && (
                      <div className={`rounded-xl border-2 border-dashed py-10 text-center transition-colors ${
                        isOver ? `${cfg.dropBorder} ${cfg.dropBg}` : 'border-gray-100'
                      }`}>
                        <Users size={16} className="mx-auto text-gray-300 mb-1.5" />
                        <p className="text-[11.5px] text-[#94a3b8]">Drop here</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── List view ─────────────────────────────── */}
      {view === 'list' && (
        <>
          {/* Filter tabs */}
          <div className="bg-white border-b border-gray-200 mb-4">
            <div className="flex px-4">
              {FILTER_TABS.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={[
                    'flex items-center gap-1.5 px-3 py-2.5 text-[12.5px] font-medium border-b-2 -mb-px transition-colors whitespace-nowrap',
                    filter === key
                      ? 'border-[#0f172a] text-[#0f172a]'
                      : 'border-transparent text-[#64748b] hover:text-[#1e293b]',
                  ].join(' ')}
                >
                  {label}
                  <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-medium ${
                    filter === key ? 'bg-[#f1f5f9] text-[#0f172a]' : 'bg-gray-100 text-[#64748b]'
                  }`}>
                    {key === 'all' ? counts.all : counts[key as OppAppStatus]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="px-6 pb-12 space-y-3">
            {filteredList.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-xl py-16 text-center">
                <Users size={22} className="mx-auto text-gray-300 mb-2" />
                <p className="text-[13px] text-[#94a3b8]">No applications.</p>
              </div>
            ) : (
              filteredList.map(app => (
                <ListCard
                  key={app.id}
                  app={app}
                  fields={fields}
                  onStatusChange={s => handleStatusChange(app.id, s)}
                />
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
