import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, ChevronDown, ClipboardList, MapPin, Calendar,
  ArrowUpRight, MoreHorizontal,
  Lightbulb, HelpCircle, TrendingUp, Filter,
} from 'lucide-react';
import { opportunitiesApi, type OppApplication } from '../../api/opportunities';
import { useToast } from '../../context/ToastContext';

// ── Types ────────────────────────────────────────────────────────────────────

type PostingStatus = OppApplication['status'];
type PostStatus = 'pending' | 'shortlisted' | 'accepted' | 'rejected';
type AnyStatus = PostingStatus | PostStatus;

export interface PostApplication {
  kind: 'post';
  id: number;
  status: PostStatus;
  created_at: string;
  post_id: number;
  title: string;
  deadline: string | null;
  org: { name: string; slug: string | null; logo_url: string | null };
}

export type PostingApplication = OppApplication & { kind: 'posting' };

export type AnyApplication = PostingApplication | PostApplication;

// ── Status config ────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<AnyStatus, {
  label: string;
  description: string;
  pill: string;
  dot: string;
}> = {
  submitted: {
    label: 'Submitted',
    description: 'Your application has been received.',
    pill: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-400',
  },
  pending: {
    label: 'Applied',
    description: 'Your application has been received.',
    pill: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-400',
  },
  reviewing: {
    label: 'In Review',
    description: 'The organisation is reviewing your application.',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-400',
  },
  shortlisted: {
    label: 'Shortlisted',
    description: 'You have been shortlisted.',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-400',
  },
  accepted: {
    label: 'Accepted',
    description: 'Congratulations! Your application was accepted.',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-400',
  },
  rejected: {
    label: 'Rejected',
    description: 'Unfortunately your application was not successful.',
    pill: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-400',
  },
  withdrawn: {
    label: 'Withdrawn',
    description: 'You withdrew this application.',
    pill: 'bg-gray-100 text-gray-500 border-gray-200',
    dot: 'bg-gray-300',
  },
};

// Tab filter buckets: map display tabs to which statuses they cover
type TabKey = 'all' | 'submitted' | 'reviewing' | 'accepted' | 'rejected' | 'withdrawn';

const TAB_ORDER: TabKey[] = ['all', 'submitted', 'reviewing', 'accepted', 'rejected', 'withdrawn'];

const TAB_LABEL: Record<TabKey, string> = {
  all: 'All',
  submitted: 'Applied',
  reviewing: 'In Review',
  accepted: 'Accepted',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

// Which statuses belong to each tab
const TAB_STATUSES: Record<TabKey, AnyStatus[]> = {
  all:       [],
  submitted: ['submitted', 'pending'],
  reviewing: ['reviewing', 'shortlisted'],
  accepted:  ['accepted'],
  rejected:  ['rejected'],
  withdrawn: ['withdrawn'],
};

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'status', label: 'By status' },
];

// ── Category badge palette ────────────────────────────────────────────────────

const CATEGORY_COLORS = [
  'bg-violet-50 text-violet-700 border-violet-200',
  'bg-sky-50 text-sky-700 border-sky-200',
  'bg-teal-50 text-teal-700 border-teal-200',
  'bg-rose-50 text-rose-700 border-rose-200',
  'bg-orange-50 text-orange-700 border-orange-200',
  'bg-indigo-50 text-indigo-700 border-indigo-200',
];

function categoryColor(id: number) {
  return CATEGORY_COLORS[id % CATEGORY_COLORS.length];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function appStatus(app: AnyApplication): AnyStatus {
  return app.status as AnyStatus;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function OrgAvatar({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={name}
        className="w-10 h-10 rounded-lg object-cover border border-gray-100 shrink-0"
      />
    );
  }
  return (
    <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
      <span className="text-[11px] font-bold text-gray-500">{initials(name)}</span>
    </div>
  );
}

interface CardMenuProps {
  app: AnyApplication;
  onWithdraw: (id: number) => void;
  withdrawing: boolean;
}

function CardMenu({ app, onWithdraw, withdrawing }: CardMenuProps) {
  const [open, setOpen] = useState(false);
  const canWithdraw = app.kind === 'posting' &&
    (app.status === 'submitted' || app.status === 'reviewing');

  if (!canWithdraw) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="p-1.5 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
      >
        <MoreHorizontal size={15} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-7 z-20 w-44 bg-white rounded-xl border border-gray-100 shadow-lg overflow-hidden">
            <button
              onClick={() => { setOpen(false); onWithdraw(app.id); }}
              disabled={withdrawing}
              className="w-full text-left px-3.5 py-2.5 text-[12.5px] text-red-600 hover:bg-red-50 transition-colors"
            >
              {withdrawing ? 'Withdrawing…' : 'Withdraw application'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ApplicationCard({
  app,
  onWithdraw,
  withdrawing,
}: {
  app: AnyApplication;
  onWithdraw: (id: number) => void;
  withdrawing: boolean;
}) {
  const status = appStatus(app);
  const cfg = STATUS_CONFIG[status];

  // Derive common fields depending on kind
  const orgName    = app.kind === 'posting' ? app.posting.organization.name   : app.org.name;
  const orgLogoUrl = app.kind === 'posting' ? app.posting.organization.logo_url : app.org.logo_url;
  const orgCity    = app.kind === 'posting' ? app.posting.organization.city ?? null : null;
  const title      = app.kind === 'posting' ? app.posting.title                : app.title;
  const location   = app.kind === 'posting'
    ? [app.posting.city, app.posting.country].filter(Boolean).join(', ')
    : null;
  const deadline   = app.kind === 'posting' ? app.posting.deadline : app.deadline;
  const cat        = app.kind === 'posting' ? app.posting.category : null;
  const detailLink = app.kind === 'posting'
    ? `/opportunities/postings/${app.posting.id}`
    : `/feed/${app.post_id}`;
  const orgLink    = app.kind === 'post' && app.org.slug
    ? `/opportunities/orgs/${app.org.slug}`
    : null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 hover:border-gray-300 hover:shadow-sm transition-all">
      <div className="flex items-start gap-3">
        <OrgAvatar name={orgName} logoUrl={orgLogoUrl} />

        <div className="flex-1 min-w-0">
          {/* Org + category row */}
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            {orgLink ? (
              <Link to={orgLink} className="text-[12px] font-medium text-gray-500 hover:text-gray-900 transition-colors truncate">
                {orgName}
              </Link>
            ) : (
              <span className="text-[12px] font-medium text-gray-500 truncate">{orgName}</span>
            )}
            {orgCity && (
              <span className="flex items-center gap-0.5 text-[11px] text-gray-400">
                <MapPin size={10} />
                {orgCity}
              </span>
            )}
            {cat && (
              <span className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10.5px] font-medium ${categoryColor(cat.id)}`}>
                {cat.name}
              </span>
            )}
            {app.kind === 'post' && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded border text-[10.5px] font-medium bg-violet-50 text-violet-700 border-violet-200">
                Feed opportunity
              </span>
            )}
          </div>

          {/* Title */}
          <Link
            to={detailLink}
            className="text-[14px] font-semibold text-gray-900 hover:text-blue-700 transition-colors leading-snug"
          >
            {title}
          </Link>

          {/* Meta row */}
          <div className="flex flex-wrap gap-3 mt-1.5">
            {location && (
              <span className="flex items-center gap-1 text-[11.5px] text-gray-400">
                <MapPin size={10} />
                {location}
              </span>
            )}
            {deadline && (
              <span className="flex items-center gap-1 text-[11.5px] text-gray-400">
                <Calendar size={10} />
                Deadline: {fmtDate(deadline)}
              </span>
            )}
            <span className="flex items-center gap-1 text-[11.5px] text-gray-400">
              <Calendar size={10} />
              Applied {fmtDate(app.created_at)}
            </span>
          </div>
        </div>

        {/* Status + menu */}
        <div className="shrink-0 flex flex-col items-end gap-2 ml-2">
          <CardMenu app={app} onWithdraw={onWithdraw} withdrawing={withdrawing} />
          <span className={`flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${cfg.pill}`}>
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
            {cfg.label}
          </span>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
        <p className="text-[11.5px] text-gray-400">{cfg.description}</p>
        <Link
          to={detailLink}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700 transition-colors"
        >
          View details <ArrowUpRight size={12} />
        </Link>
      </div>
    </div>
  );
}

// ── Sidebar cards ─────────────────────────────────────────────────────────────

function OverviewCard({ apps }: { apps: AnyApplication[] }) {
  const counts = useMemo(() => {
    let submitted = 0, reviewing = 0, accepted = 0, rejected = 0, withdrawn = 0;
    apps.forEach(a => {
      const s = appStatus(a);
      if (s === 'submitted' || s === 'pending') submitted++;
      else if (s === 'reviewing' || s === 'shortlisted') reviewing++;
      else if (s === 'accepted') accepted++;
      else if (s === 'rejected') rejected++;
      else if (s === 'withdrawn') withdrawn++;
    });
    return { submitted, reviewing, accepted, rejected, withdrawn };
  }, [apps]);

  const rows = [
    { label: 'Applied',    value: counts.submitted,  color: 'text-blue-600' },
    { label: 'In Review',  value: counts.reviewing,  color: 'text-amber-600' },
    { label: 'Accepted',   value: counts.accepted,   color: 'text-emerald-600' },
    { label: 'Rejected',   value: counts.rejected,   color: 'text-red-500' },
    { label: 'Withdrawn',  value: counts.withdrawn,  color: 'text-gray-400' },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp size={14} className="text-gray-400" />
        <p className="text-[12px] font-semibold text-gray-700 uppercase tracking-wide">Overview</p>
      </div>
      <div className="text-center mb-4">
        <p className="text-[32px] font-bold text-gray-900 leading-none">{apps.length}</p>
        <p className="text-[12px] text-gray-400 mt-0.5">total applications</p>
      </div>
      <div className="space-y-2">
        {rows.map(row => (
          <div key={row.label} className="flex items-center justify-between">
            <span className="text-[12px] text-gray-500">{row.label}</span>
            <span className={`text-[13px] font-semibold ${row.color}`}>{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TipsCard() {
  const tips = [
    'Tailor your cover letter to each opportunity.',
    'Apply early — deadlines fill up fast.',
    'Follow up politely if you haven\'t heard back in 2 weeks.',
    'Keep your profile complete and up to date.',
  ];
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center gap-2 mb-3">
        <Lightbulb size={14} className="text-amber-400" />
        <p className="text-[12px] font-semibold text-gray-700 uppercase tracking-wide">Application tips</p>
      </div>
      <ul className="space-y-2">
        {tips.map((tip, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className="w-4 h-4 rounded-full bg-gray-100 text-gray-500 text-[9px] font-bold flex items-center justify-center shrink-0 mt-0.5">
              {i + 1}
            </span>
            <p className="text-[12px] text-gray-500 leading-snug">{tip}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HelpCard() {
  return (
    <div className="bg-gray-50 rounded-xl border border-gray-200 p-4">
      <div className="flex items-center gap-2 mb-2">
        <HelpCircle size={14} className="text-gray-400" />
        <p className="text-[12px] font-semibold text-gray-600">Need help?</p>
      </div>
      <p className="text-[12px] text-gray-400 leading-relaxed mb-3">
        Have questions about an application or the process?
      </p>
      <Link
        to="/messages"
        className="inline-flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700 transition-colors"
      >
        Contact support <ArrowUpRight size={11} />
      </Link>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function MyApplicationsPage() {
  const toast = useToast();
  const [apps, setApps]               = useState<AnyApplication[]>([]);
  const [loading, setLoading]         = useState(true);
  const [withdrawing, setWithdrawing] = useState<number | null>(null);
  const [activeTab, setActiveTab]     = useState<TabKey>('all');
  const [query, setQuery]             = useState('');
  const [sort, setSort]               = useState('newest');

  useEffect(() => {
    opportunitiesApi.myApplications()
      .then(data => setApps(data as AnyApplication[]))
      .catch(() => toast.error('Failed to load applications'))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleWithdraw = async (id: number) => {
    if (withdrawing !== null) return;
    if (!confirm('Withdraw this application?')) return;
    setWithdrawing(id);
    try {
      await opportunitiesApi.withdrawApplication(id);
      setApps(prev => prev.map(a =>
        a.kind === 'posting' && a.id === id ? { ...a, status: 'withdrawn' } : a
      ));
      toast.success('Application withdrawn');
    } catch (err: unknown) {
      toast.error((err as { message?: string })?.message ?? 'Failed to withdraw');
    } finally {
      setWithdrawing(null);
    }
  };

  const counts = useMemo(() => {
    const c: Record<TabKey, number> = {
      all: apps.length, submitted: 0, reviewing: 0, accepted: 0, rejected: 0, withdrawn: 0,
    };
    apps.forEach(a => {
      const s = appStatus(a);
      if (s === 'submitted' || s === 'pending') c.submitted++;
      else if (s === 'reviewing' || s === 'shortlisted') c.reviewing++;
      else if (s === 'accepted') c.accepted++;
      else if (s === 'rejected') c.rejected++;
      else if (s === 'withdrawn') c.withdrawn++;
    });
    return c;
  }, [apps]);

  const filtered = useMemo(() => {
    let list = activeTab === 'all'
      ? apps
      : apps.filter(a => TAB_STATUSES[activeTab].includes(appStatus(a)));

    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(a => {
        const title = a.kind === 'posting' ? a.posting.title : a.title;
        const org   = a.kind === 'posting' ? a.posting.organization.name : a.org.name;
        const cat   = a.kind === 'posting' ? (a.posting.category?.name ?? '') : '';
        return title.toLowerCase().includes(q) ||
               org.toLowerCase().includes(q) ||
               cat.toLowerCase().includes(q);
      });
    }

    if (sort === 'newest') list = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
    else if (sort === 'oldest') list = [...list].sort((a, b) => a.created_at.localeCompare(b.created_at));
    else if (sort === 'status') {
      const order: Record<AnyStatus, number> = {
        accepted: 0, shortlisted: 1, reviewing: 2, submitted: 3, pending: 4, rejected: 5, withdrawn: 6,
      };
      list = [...list].sort((a, b) => order[appStatus(a)] - order[appStatus(b)]);
    }

    return list;
  }, [apps, activeTab, query, sort]);

  return (
    <div>
      {/* Page header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-[18px] font-bold text-gray-900">My Applications</h1>
          <p className="text-[12px] text-gray-400 mt-0.5">Track and manage your opportunity applications</p>
        </div>
        <Link
          to="/opportunities/orgs"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-blue-600 hover:text-blue-700 transition-colors"
        >
          Browse organisations <ArrowUpRight size={13} />
        </Link>
      </div>

      <div className="flex gap-6 items-start">

        {/* ── Main column ──────────────────────────────────────────── */}
        <div className="flex-1 min-w-0">

          {/* Tabs */}
          <div className="flex items-center gap-1 border-b border-gray-200 mb-4 overflow-x-auto">
            {TAB_ORDER.map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={[
                  'flex items-center gap-1.5 px-3 py-2.5 text-[12.5px] font-medium whitespace-nowrap border-b-2 -mb-px transition-colors',
                  activeTab === tab
                    ? 'border-gray-900 text-gray-900'
                    : 'border-transparent text-gray-500 hover:text-gray-700',
                ].join(' ')}
              >
                {TAB_LABEL[tab]}
                {counts[tab] > 0 && (
                  <span className={[
                    'px-1.5 py-0.5 rounded-full text-[10px] font-semibold',
                    activeTab === tab ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500',
                  ].join(' ')}>
                    {counts[tab]}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Filters row */}
          <div className="flex items-center gap-2 mb-4">
            <div className="flex-1 relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search applications…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-gray-200 bg-white text-[12.5px] text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 transition"
              />
            </div>
            <div className="relative">
              <select
                value={sort}
                onChange={e => setSort(e.target.value)}
                className="appearance-none pl-3 pr-7 py-1.5 rounded-lg border border-gray-200 bg-white text-[12.5px] text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 transition cursor-pointer"
              >
                {SORT_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-[12.5px] text-gray-500">
              <Filter size={12} />
              <span>{filtered.length} result{filtered.length !== 1 ? 's' : ''}</span>
            </div>
          </div>

          {/* List */}
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-gray-200 h-[120px] animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <ClipboardList size={32} className="mx-auto text-gray-200 mb-3" />
              <p className="text-[14px] font-semibold text-gray-700">
                {apps.length === 0 ? 'No applications yet' : 'No results match your filters'}
              </p>
              <p className="text-[12.5px] text-gray-400 mt-1 mb-5">
                {apps.length === 0
                  ? 'Find an opportunity and submit your first application.'
                  : 'Try adjusting your search or filters.'}
              </p>
              {apps.length === 0 && (
                <Link
                  to="/opportunities/orgs"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-900 text-white text-[12.5px] font-semibold rounded-lg hover:bg-gray-800 transition-colors"
                >
                  Browse organisations <ArrowUpRight size={13} />
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map(app => (
                <ApplicationCard
                  key={`${app.kind}-${app.id}`}
                  app={app}
                  onWithdraw={handleWithdraw}
                  withdrawing={withdrawing === app.id}
                />
              ))}
            </div>
          )}
        </div>

        {/* ── Sidebar ───────────────────────────────────────────────── */}
        <div className="w-64 shrink-0 hidden lg:flex flex-col gap-4">
          <OverviewCard apps={apps} />
          <TipsCard />
          <HelpCard />
        </div>

      </div>
    </div>
  );
}
