import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, Users, ExternalLink, Filter, ChevronDown,
  Briefcase, Globe, Building2, Bookmark,
  BookmarkCheck, ChevronRight, ArrowRight, CheckCircle2,
  Handshake, Target, Sparkles, Calendar,
} from 'lucide-react';
import { opportunitiesApi, type OppOrg, type OrgStats } from '../../api/opportunities';
import type { OppPosting } from '../../api/opportunities';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

// ── Helpers ────────────────────────────────────────────────

function fmtNum(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K`;
  return String(n);
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  'Youth & Education': <Sparkles size={13} />,
  'Social Impact':     <Handshake size={13} />,
  'Culture & Arts':    <Target size={13} />,
  'Environment':       <Globe size={13} />,
  'Technology':        <Building2 size={13} />,
  'Human Rights':      <CheckCircle2 size={13} />,
};

const ORG_GRADIENTS = [
  'from-violet-500 to-purple-700',
  'from-blue-500 to-cyan-600',
  'from-emerald-500 to-teal-600',
  'from-orange-500 to-red-500',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-yellow-600',
  'from-sky-500 to-blue-600',
  'from-indigo-500 to-violet-600',
];

function orgGradient(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xfffff;
  return ORG_GRADIENTS[h % ORG_GRADIENTS.length];
}

function orgAbbr(name: string) {
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return name.slice(0, 3).toUpperCase();
  return words.slice(0, 3).map(w => w[0]).join('').toUpperCase();
}

// ── Sub-components ─────────────────────────────────────────

function FollowButton({ org, onToggle }: { org: OppOrg; onToggle: (slug: string, f: boolean) => void }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const handle = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      if (org.is_following) { await opportunitiesApi.unfollowOrg(org.slug); onToggle(org.slug, false); }
      else                  { await opportunitiesApi.followOrg(org.slug);   onToggle(org.slug, true);  }
    } finally { setBusy(false); }
  };
  return (
    <button
      onClick={handle}
      disabled={busy}
      className={[
        'text-[12px] px-3 py-1 rounded-full font-semibold transition-all',
        org.is_following
          ? 'bg-primary-50 text-primary-700 border border-primary-200 hover:bg-primary-100'
          : 'bg-[#1e293b] text-white hover:bg-[#334155]',
      ].join(' ')}
    >
      {org.is_following ? 'Following' : 'Follow'}
    </button>
  );
}

// Featured card — matches mockup exactly
function FeaturedOrgCard({ org, onToggle }: { org: OppOrg; onToggle: (slug: string, f: boolean) => void }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);

  const handleBookmark = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!user || busy) return;
    setBusy(true);
    try {
      if (org.is_following) { await opportunitiesApi.unfollowOrg(org.slug); onToggle(org.slug, false); }
      else                  { await opportunitiesApi.followOrg(org.slug);   onToggle(org.slug, true);  }
    } finally { setBusy(false); }
  };

  return (
    <Link to={`/opportunities/orgs/${org.slug}`} className="block group">
      <div className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5">

        {/* Cover + overlapping badge wrapper */}
        <div className="relative">
          {/* Cover image */}
          <div className="h-[150px] rounded-t-2xl overflow-hidden">
            {org.cover_image_url ? (
              <img src={org.cover_image_url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            ) : (
              <div className={`w-full h-full bg-gradient-to-br ${orgGradient(org.name)}`} />
            )}
          </div>

          {/* Bookmark — top right */}
          <button onClick={handleBookmark} className="absolute top-2.5 right-2.5 w-7 h-7 flex items-center justify-center">
            {org.is_following
              ? <BookmarkCheck size={15} className="text-white drop-shadow" />
              : <Bookmark size={15} className="text-white/80 hover:text-white drop-shadow" />
            }
          </button>

          {/* Logo badge — straddles cover/body boundary */}
          <div className="absolute left-4 bottom-0 translate-y-1/2 z-10">
            {org.logo_url ? (
              <img src={org.logo_url} alt="" className="w-12 h-12 rounded-xl bg-white object-contain p-1 shadow-md border-2 border-white" />
            ) : (
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${orgGradient(org.name)} flex items-center justify-center shadow-md border-2 border-white`}>
                <span className="text-[11px] font-extrabold text-white tracking-tight leading-none">
                  {orgAbbr(org.name)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Card body */}
        <div className="px-4 pt-9 pb-4">
          <h3 className="text-[15px] font-bold text-gray-900 group-hover:text-primary-700 transition-colors leading-snug">
            {org.name}
          </h3>
          {(org.city || org.country) && (
            <p className="text-[12px] text-gray-400 mt-0.5">
              {[org.city, org.country].filter(Boolean).join(', ')}
            </p>
          )}
          {org.description && (
            <p className="text-[12.5px] text-gray-500 mt-2 line-clamp-3 leading-relaxed">
              {org.description}
            </p>
          )}
          {org.category_name && (
            <span className="inline-block mt-2.5 text-[11.5px] font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full">
              {org.category_name}
            </span>
          )}

          {/* Stats + Follow */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-[12px] text-gray-400">
                <Users size={12} />
                {fmtNum(org.follower_count)} member{org.follower_count !== 1 ? 's' : ''}
              </span>
              {org.posting_count > 0 && (
                <span className="flex items-center gap-1.5 text-[12px] text-gray-400">
                  <Briefcase size={12} />
                  {org.posting_count} opportunit{org.posting_count !== 1 ? 'ies' : 'y'}
                </span>
              )}
            </div>
            <FollowButton org={org} onToggle={onToggle} />
          </div>
        </div>

      </div>
    </Link>
  );
}

// ── Main page ──────────────────────────────────────────────

export default function OrgsPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [allOrgs,     setAllOrgs]     = useState<OppOrg[]>([]);
  const [stats,       setStats]       = useState<OrgStats | null>(null);
  const [latestPosts, setLatestPosts] = useState<OppPosting[]>([]);
  const [loading,     setLoading]     = useState(true);

  const [q,           setQ]           = useState('');
  const [search,      setSearch]      = useState('');
  const [country,     setCountry]     = useState('');
  const [categoryId,  setCategoryId]  = useState('');
  const [size,        setSize]        = useState('');

  // Load initial data
  useEffect(() => {
    Promise.all([
      opportunitiesApi.orgStats(),
      opportunitiesApi.orgs(),
      opportunitiesApi.postings(),
    ]).then(([s, o, p]) => {
      setStats(s);
      setAllOrgs(o);
      setLatestPosts(p.slice(0, 4));
    }).catch(() => {
      toast.error('Failed to load organisations');
    }).finally(() => setLoading(false));
  }, [toast]);

  // Reload orgs when filters change
  const loadOrgs = useCallback(async () => {
    try {
      const data = await opportunitiesApi.orgs({
        q: search || undefined,
        country: country || undefined,
        category: categoryId ? Number(categoryId) : undefined,
      });
      setAllOrgs(data);
    } catch {
      toast.error('Failed to load organisations');
    }
  }, [search, country, categoryId, toast]);

  useEffect(() => {
    if (!loading) loadOrgs();
  }, [search, country, categoryId]);  // eslint-disable-line

  const handleFollowToggle = (slug: string, following: boolean) => {
    setAllOrgs(prev => prev.map(o =>
      o.slug === slug ? { ...o, is_following: following, follower_count: o.follower_count + (following ? 1 : -1) } : o
    ));
  };

  // Client-side size filter
  const filteredOrgs = useMemo(() => {
    if (!size) return allOrgs;
    return allOrgs.filter(o => {
      if (size === 'small')  return o.follower_count < 50;
      if (size === 'medium') return o.follower_count >= 50 && o.follower_count <= 200;
      if (size === 'large')  return o.follower_count > 200;
      return true;
    });
  }, [allOrgs, size]);

  const featuredOrgs  = allOrgs.filter(o => o.is_featured);
  const allCountries  = useMemo(() => [...new Set(allOrgs.map(o => o.country).filter(Boolean))].sort(), [allOrgs]);

  const hasFilters = search || country || categoryId || size;
  const displayOrgs = hasFilters ? filteredOrgs : allOrgs;

  const handleSearch = (e: React.FormEvent) => { e.preventDefault(); setSearch(q); };
  const clearFilters = () => { setQ(''); setSearch(''); setCountry(''); setCategoryId(''); setSize(''); };

  // Category click: set filter and scroll down
  const mainRef = useRef<HTMLDivElement>(null);
  const handleCategoryClick = (id: number) => {
    setCategoryId(String(id));
    mainRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex-1 flex flex-col w-full">
        <div ref={mainRef} className="grid grid-cols-1 lg:grid-cols-[2fr_0.75fr] gap-6 items-start flex-1">

          {/* ── Left column (2/3) ─────────────────────── */}
          <div className="min-w-0 space-y-6">

            {/* Search + Filter bar */}
            <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={q}
                  onChange={e => setQ(e.target.value)}
                  placeholder="Search organisations..."
                  className="w-full pl-9 pr-4 py-2 text-[13px] border border-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white placeholder-gray-400"
                />
              </div>
              <div className="relative">
                <select
                  value={country}
                  onChange={e => setCountry(e.target.value)}
                  className="appearance-none pl-3 pr-8 py-2 text-[13px] border border-gray-100 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-400 text-gray-600 cursor-pointer"
                >
                  <option value="">All Countries</option>
                  {allCountries.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
              <div className="relative">
                <select
                  value={categoryId}
                  onChange={e => setCategoryId(e.target.value)}
                  className="appearance-none pl-3 pr-8 py-2 text-[13px] border border-gray-100 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-400 text-gray-600 cursor-pointer"
                >
                  <option value="">All Categories</option>
                  {(stats?.categories ?? []).map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
              <div className="relative">
                <select
                  value={size}
                  onChange={e => setSize(e.target.value)}
                  className="appearance-none pl-3 pr-8 py-2 text-[13px] border border-gray-100 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-400 text-gray-600 cursor-pointer"
                >
                  <option value="">All Sizes</option>
                  <option value="small">Small (&lt;50)</option>
                  <option value="medium">Medium (50–200)</option>
                  <option value="large">Large (200+)</option>
                </select>
                <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
              <button type="submit"
                className="flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-gray-600 border border-gray-100 rounded-lg bg-white hover:bg-gray-50 transition-colors"
              >
                <Filter size={13} />
                Filters
              </button>
              {hasFilters && (
                <button type="button" onClick={clearFilters}
                  className="text-[12px] font-medium text-red-500 hover:text-red-700 transition-colors px-1"
                >
                  Clear
                </button>
              )}
            </form>

            {/* Browse by Category */}
            {stats && stats.categories.length > 0 && (
              <div>
                <h2 className="text-[15px] font-bold text-[#1e293b] mb-3">Browse by Category</h2>
                <div className="flex flex-wrap gap-2">
                  {stats.categories.slice(0, 7).map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => handleCategoryClick(cat.id)}
                      className={[
                        'flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium transition-all',
                        categoryId === String(cat.id)
                          ? 'bg-primary-600 text-white shadow-sm'
                          : 'bg-white text-gray-700 shadow-sm hover:shadow hover:text-primary-700',
                      ].join(' ')}
                    >
                      <span className="text-gray-500">{CATEGORY_ICONS[cat.name] ?? <Globe size={13} />}</span>
                      <span>{cat.name}</span>
                      <span className={`text-[11px] font-semibold ${categoryId === String(cat.id) ? 'text-primary-100' : 'text-gray-400'}`}>
                        {cat.org_count}
                      </span>
                    </button>
                  ))}
                  {stats.categories.length > 7 && (
                    <button
                      onClick={() => {}}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white shadow-sm text-[13px] font-medium text-gray-500 hover:shadow transition-all"
                    >
                      ••• More
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Org cards */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl h-64 animate-pulse shadow-sm" />
                ))}
              </div>
            ) : (
              <div>
                {hasFilters && (
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-[16px] font-bold text-[#1e293b]">Results ({displayOrgs.length})</h2>
                    <button onClick={clearFilters} className="text-[13px] font-medium text-primary-600 hover:text-primary-700 transition-colors">
                      Clear filters
                    </button>
                  </div>
                )}
                {displayOrgs.length === 0 ? (
                  <div className="bg-white rounded-xl shadow-sm py-16 text-center">
                    <Search size={28} className="mx-auto text-gray-200 mb-3" />
                    <p className="text-[14px] font-medium text-gray-500">No organisations found</p>
                    {hasFilters && (
                      <button onClick={clearFilters} className="mt-2 text-[13px] text-primary-600 hover:underline">Clear filters</button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {(hasFilters ? displayOrgs : (featuredOrgs.length > 0 ? featuredOrgs : allOrgs)).slice(0, hasFilters ? 100 : 8).map(org => (
                      <FeaturedOrgCard key={org.slug} org={org} onToggle={handleFollowToggle} />
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>

          {/* ── Right sidebar (1/3) ───────────────────── */}
          <div className="space-y-5">

            {/* Page heading */}
            <div>
              <h2 className="text-[18px] font-bold text-[#1e293b]">
                {featuredOrgs.length > 0 ? 'Featured Organisations' : 'All Organisations'}
              </h2>
              <p className="text-[12.5px] text-gray-400 mt-1">
                {featuredOrgs.length > 0
                  ? 'Organisations making an impact and offering meaningful opportunities.'
                  : 'Discover communities and Erasmus+ opportunities.'}
              </p>
            </div>

            {/* About Organisations */}
            <div className="bg-white rounded-xl shadow-sm p-5">
              <h3 className="text-[14px] font-bold text-[#1e293b] mb-3">About Organisations</h3>
              <p className="text-[12.5px] text-gray-500 leading-relaxed mb-4">
                Organisations on GiLE share opportunities, build partnerships and create positive change through Erasmus+ and international collaboration.
              </p>
              <ul className="space-y-2 mb-4">
                {[
                  'Find opportunities that match your goals',
                  'Connect with organisations worldwide',
                  'Collaborate on projects and initiatives',
                  'Make a real impact together',
                ].map(item => (
                  <li key={item} className="flex items-start gap-2 text-[12.5px] text-gray-600">
                    <CheckCircle2 size={13} className="text-primary-500 mt-0.5 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => navigate('/opportunities')}
                className="flex items-center gap-1.5 text-[12.5px] font-semibold text-primary-600 hover:text-primary-700 transition-colors border border-primary-200 px-3 py-1.5 rounded-lg hover:bg-primary-50"
              >
                Learn how it works <ArrowRight size={13} />
              </button>
            </div>

            {/* Latest Erasmus+ Opportunities */}
            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50">
                <h3 className="text-[13.5px] font-bold text-[#1e293b]">Latest Erasmus+ Opportunities</h3>
                <Link to="/opportunities" className="flex items-center gap-0.5 text-[11.5px] font-medium text-primary-600 hover:text-primary-700 transition-colors">
                  View all <ChevronRight size={12} />
                </Link>
              </div>
              {loading ? (
                <div className="divide-y divide-gray-50 animate-pulse">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex gap-3 px-4 py-3">
                      <div className="w-14 h-14 bg-gray-100 rounded-lg shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-2.5 bg-gray-100 rounded w-16" />
                        <div className="h-3 bg-gray-100 rounded w-full" />
                        <div className="h-2.5 bg-gray-100 rounded w-24" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : latestPosts.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <Briefcase size={22} className="mx-auto text-gray-200 mb-2" />
                  <p className="text-[12.5px] text-gray-400">No open opportunities yet.</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {latestPosts.map(post => (
                    <Link
                      key={post.id}
                      to={`/opportunities/postings/${post.id}`}
                      className="flex gap-3 px-4 py-3 hover:bg-gray-50/60 transition-colors group"
                    >
                      <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-gray-100">
                        {post.cover_image_url ? (
                          <img src={post.cover_image_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className={`w-full h-full bg-gradient-to-br ${orgGradient(post.title)}`} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        {post.category && (
                          <p className="text-[10.5px] font-semibold text-primary-600 uppercase tracking-wide mb-0.5">
                            {post.category.name}
                          </p>
                        )}
                        <p className="text-[12.5px] font-semibold text-gray-900 group-hover:text-primary-700 transition-colors line-clamp-1 leading-snug">
                          {post.title}
                        </p>
                        {(post.city || post.country) && (
                          <p className="text-[11.5px] text-gray-400 mt-0.5">
                            {[post.city, post.country].filter(Boolean).join(', ')}
                          </p>
                        )}
                        {post.deadline && (
                          <p className="flex items-center gap-1 text-[11px] text-gray-400 mt-0.5">
                            <Calendar size={10} />
                            {new Date(post.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
              {latestPosts.length > 0 && (
                <div className="px-4 py-3 border-t border-gray-50">
                  <Link to="/opportunities" className="flex items-center gap-1 text-[12.5px] font-medium text-primary-600 hover:text-primary-700 transition-colors">
                    View all opportunities <ArrowRight size={13} />
                  </Link>
                </div>
              )}
            </div>

            {/* Quick Links */}
            {allOrgs.some(o => o.website) && (
              <div className="bg-white rounded-xl shadow-sm p-4">
                <h3 className="text-[13px] font-bold text-[#1e293b] mb-3">Quick Links</h3>
                <div className="space-y-2">
                  {allOrgs.filter(o => o.website).slice(0, 4).map(org => (
                    <a
                      key={org.slug}
                      href={org.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-[12.5px] text-primary-600 hover:text-primary-700 transition-colors"
                    >
                      <ExternalLink size={12} className="shrink-0" />
                      {org.name}
                    </a>
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>

        {/* ── CTA — full width, pinned to bottom ──────── */}
        <div className="mt-auto pt-6 bg-white rounded-xl shadow-sm px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-primary-50 rounded-full flex items-center justify-center shrink-0">
              <Building2 size={16} className="text-primary-600" />
            </div>
            <div>
              <p className="text-[13.5px] font-bold text-[#1e293b]">Are you an organisation?</p>
              <p className="text-[12px] text-gray-400">Join GiLE and reach thousands of young changemakers.</p>
            </div>
          </div>
          <button
            onClick={() => navigate('/opportunities/org-apply')}
            className="shrink-0 px-4 py-2 text-[13px] font-semibold text-[#1e293b] border border-[#1e293b] rounded-lg hover:bg-[#1e293b] hover:text-white transition-all"
          >
            Register your organisation
          </button>
        </div>
      </div>
    </div>
  );
}
