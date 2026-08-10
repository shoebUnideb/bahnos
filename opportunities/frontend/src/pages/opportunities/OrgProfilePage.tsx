import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin, ArrowLeft, Briefcase, Newspaper,
  Globe, MessageSquare, MoreHorizontal, CheckCircle,
  ExternalLink, ChevronRight, Calendar, Info, Tag,
  Edit3, Layers, Users,
} from 'lucide-react';
import { opportunitiesApi, type OppOrg, type OppPosting } from '../../api/opportunities';
import { feedApi } from '../../api/feed';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { FeedPost } from '../../types';
import PostCard from '../../components/feed/PostCard';
import CreatePostModal from '../../components/feed/CreatePostModal';

type Tab = 'overview' | 'posts' | 'opportunities' | 'events' | 'about' | 'members';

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

function fmtNum(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K`;
  return String(n);
}

export default function OrgProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const toast = useToast();

  const [org,        setOrg]        = useState<OppOrg | null>(null);
  const [postings,   setPostings]   = useState<OppPosting[]>([]);
  const [posts,      setPosts]      = useState<FeedPost[]>([]);
  const [tab,        setTab]        = useState<Tab>('overview');
  const [loading,    setLoading]    = useState(true);
  const [busy,       setBusy]       = useState(false);
  const [editPost,   setEditPost]   = useState<FeedPost | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [isOrgOwner, setIsOrgOwner] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    Promise.all([
      opportunitiesApi.orgDetail(slug),
      opportunitiesApi.orgPostings(slug),
      feedApi.listByOrg(slug),
      user ? opportunitiesApi.myOrg().catch(() => null) : Promise.resolve(null),
    ]).then(([o, p, fp, myOrg]) => {
      setOrg(o as OppOrg);
      setPostings(p as OppPosting[]);
      setPosts(fp as FeedPost[]);
      if (myOrg && (myOrg as OppOrg | null)?.slug === slug) setIsOrgOwner(true);
    }).catch(() => {
      toast.error('Organisation not found');
    }).finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, user]);

  const handleFollow = async () => {
    if (!org || busy) return;
    setBusy(true);
    try {
      if (org.is_following) {
        await opportunitiesApi.unfollowOrg(org.slug);
        setOrg({ ...org, is_following: false, follower_count: org.follower_count - 1 });
      } else {
        await opportunitiesApi.followOrg(org.slug);
        setOrg({ ...org, is_following: true, follower_count: org.follower_count + 1 });
      }
    } finally { setBusy(false); }
  };

  const handlePostUpdate = (updated: FeedPost) =>
    setPosts(prev => prev.map(p => p.id === updated.id ? updated : p));
  const handlePostDelete = (id: number) =>
    setPosts(prev => prev.filter(p => p.id !== id));
  const handlePostSaved = (saved: FeedPost) => {
    setPosts(prev => {
      const exists = prev.find(p => p.id === saved.id);
      return exists ? prev.map(p => p.id === saved.id ? saved : p) : [saved, ...prev];
    });
    setEditPost(null);
    setShowCreate(false);
  };

  const countries = useMemo(() =>
    [...new Set(postings.map(p => p.country).filter(Boolean))],
    [postings]
  );

  const popularTopics = useMemo(() => {
    const all = posts.flatMap(p => p.tags_list ?? []);
    const counts: Record<string, number> = {};
    all.forEach(t => { counts[t] = (counts[t] ?? 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 8);
  }, [posts]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <div className="px-6 py-5 animate-pulse space-y-3">
          <div className="h-3 w-32 bg-gray-200 rounded-md" />
          <div className="h-[200px] bg-white border border-gray-200 rounded-xl" />
          <div className="h-11 bg-white border border-gray-200 rounded-xl" />
          <div className="grid grid-cols-[2fr_0.75fr] gap-4">
            <div className="h-64 bg-white border border-gray-200 rounded-xl" />
            <div className="h-64 bg-white border border-gray-200 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!org) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <p className="text-[13px] text-[#64748b]">Organisation not found.</p>
      </div>
    );
  }

  const TABS: { key: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { key: 'overview',      label: 'Overview',      icon: <Layers size={13} /> },
    { key: 'posts',         label: 'Posts',          icon: <Newspaper size={13} />,  count: posts.length },
    { key: 'opportunities', label: 'Opportunities',  icon: <Briefcase size={13} />,  count: postings.length },
    { key: 'events',        label: 'Events',         icon: <Calendar size={13} />,   count: 0 },
    { key: 'about',         label: 'About',          icon: <Info size={13} /> },
    { key: 'members',       label: 'Members',        icon: <Users size={13} />,       count: org.follower_count },
  ];

  // ── Feed content ───────────────────────────────
  const feedContent = (
    <div className="space-y-3">
      {isOrgOwner && (
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="flex items-center gap-3">
            {user?.profile_picture ? (
              <img src={user.profile_picture} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0" />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-[#64748b] text-[12px] font-bold shrink-0">
                {user?.first_name?.[0] ?? user?.username?.[0] ?? 'U'}
              </div>
            )}
            <button
              onClick={() => setShowCreate(true)}
              className="flex-1 text-left px-3.5 py-2 rounded-lg bg-white text-[13px] text-[#94a3b8] hover:bg-gray-50 transition-colors"
            >
              Write something on behalf of {org.name}...
            </button>
          </div>
          <div className="flex items-center gap-2 mt-3">
            {[
              { label: 'Post',          icon: <Edit3 size={12} /> },
              { label: 'Opportunity',   icon: <Briefcase size={12} /> },
              { label: 'Event',         icon: <Calendar size={12} /> },
              { label: 'Image / Video', icon: <Globe size={12} /> },
            ].map(({ label, icon }) => (
              <button
                key={label}
                onClick={() => setShowCreate(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-[12px] text-[#64748b] hover:bg-gray-50 hover:text-[#1e293b] transition-colors"
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {posts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-16 text-center">
          <Newspaper size={22} className="mx-auto text-gray-300 mb-2" />
          <p className="text-[13px] text-[#94a3b8]">No posts yet.</p>
        </div>
      ) : (
        posts.map(p => (
          <PostCard
            key={p.id}
            post={p}
            onUpdate={handlePostUpdate}
            onDelete={handlePostDelete}
            onEdit={setEditPost}
          />
        ))
      )}
    </div>
  );

  // ── Postings content ───────────────────────────
  const postingsContent = (
    <div className="space-y-2">
      {postings.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-16 text-center">
          <Briefcase size={22} className="mx-auto text-gray-300 mb-2" />
          <p className="text-[13px] text-[#94a3b8]">No open opportunities at the moment.</p>
        </div>
      ) : postings.map(p => (
        <Link
          key={p.id}
          to={`/opportunities/postings/${p.id}`}
          className="block bg-white border border-gray-200 rounded-xl p-4 hover:border-gray-300 transition-all group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-[13.5px] font-semibold text-[#0f172a] group-hover:text-blue-600 transition-colors">
                {p.title}
              </h3>
              {p.summary && (
                <p className="text-[12.5px] text-[#64748b] mt-0.5 line-clamp-1">{p.summary}</p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {p.deadline && (
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-[#64748b] bg-gray-100 px-2 py-0.5 rounded-md">
                    <Calendar size={10} />
                    {new Date(p.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                  </span>
                )}
                {(p.city || p.country) && (
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-[#64748b] bg-gray-100 px-2 py-0.5 rounded-md">
                    <MapPin size={10} />
                    {[p.city, p.country].filter(Boolean).join(', ')}
                  </span>
                )}
              </div>
            </div>
            {p.has_applied && (
              <span className="shrink-0 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                Applied
              </span>
            )}
          </div>
        </Link>
      ))}
    </div>
  );

  // ── About tab ──────────────────────────────────
  const aboutContent = (
    <div className="bg-white border border-gray-200 rounded-xl">
      <div className="px-5 py-4 border-b border-gray-100">
        <h3 className="text-[13.5px] font-semibold text-[#0f172a]">About {org.name}</h3>
      </div>
      <div className="px-5 py-4 space-y-3">
        {org.description && (
          <p className="text-[13px] text-[#475569] leading-relaxed">{org.description}</p>
        )}
        <div className="space-y-2.5">
          {org.category_name && (
            <div className="flex items-center gap-2 text-[13px] text-[#475569]">
              <Tag size={13} className="text-[#94a3b8] shrink-0" />
              {org.category_name}
            </div>
          )}
          {(org.city || org.country) && (
            <div className="flex items-center gap-2 text-[13px] text-[#475569]">
              <MapPin size={13} className="text-[#94a3b8] shrink-0" />
              {[org.city, org.country].filter(Boolean).join(', ')}
            </div>
          )}
          {org.website && (
            <a href={org.website} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 text-[13px] text-blue-600 hover:text-blue-700 transition-colors"
            >
              <ExternalLink size={13} className="shrink-0" />
              {org.website}
            </a>
          )}
        </div>
      </div>
    </div>
  );

  // ── Events tab ─────────────────────────────────
  const eventsContent = (
    <div className="bg-white border border-gray-200 rounded-xl py-16 text-center">
      <Calendar size={22} className="mx-auto text-gray-300 mb-2" />
      <p className="text-[13px] text-[#94a3b8]">No events yet.</p>
    </div>
  );

  // ── Members tab ────────────────────────────────
  const membersContent = (
    <div className="bg-white border border-gray-200 rounded-xl py-16 text-center">
      <Users size={22} className="mx-auto text-gray-300 mb-2" />
      <p className="text-[13px] text-[#94a3b8]">
        {org.follower_count > 0
          ? `${fmtNum(org.follower_count)} member${org.follower_count !== 1 ? 's' : ''} following this organisation.`
          : 'No members yet.'}
      </p>
    </div>
  );

  // ── Sidebar ────────────────────────────────────
  const COUNTRIES_SHOWN = 6;
  const sidebar = (
    <div className="space-y-3">

      {/* About */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <h3 className="text-[13px] font-semibold text-[#0f172a]">About</h3>
        </div>
        <div className="px-4 py-3 space-y-2">
          {org.description && (
            <p className="text-[12.5px] text-[#64748b] leading-relaxed line-clamp-3">
              {org.description}
            </p>
          )}
          <div className="space-y-1.5 pt-1">
            {org.category_name && (
              <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
                <Tag size={11} className="text-[#94a3b8] shrink-0" />
                {org.category_name}
              </div>
            )}
            {org.status === 'approved' && (
              <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
                <CheckCircle size={11} className="text-emerald-500 shrink-0" />
                Verified organisation
              </div>
            )}
            {org.website && (
              <a href={org.website} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 text-[12px] text-blue-600 hover:text-blue-700 transition-colors"
              >
                <ExternalLink size={11} className="shrink-0" />
                Website
              </a>
            )}
          </div>
        </div>
        <div className="px-4 py-3 border-t border-gray-100">
          <button
            onClick={() => setTab('about')}
            className="flex items-center gap-0.5 text-[12px] font-medium text-blue-600 hover:text-blue-700 transition-colors"
          >
            View full profile <ChevronRight size={12} />
          </button>
        </div>
      </div>

      {/* Open Opportunities */}
      {postings.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <h3 className="text-[13px] font-semibold text-[#0f172a]">Open Opportunities</h3>
            <button
              onClick={() => setTab('opportunities')}
              className="flex items-center gap-0.5 text-[11.5px] font-medium text-blue-600 hover:text-blue-700 transition-colors"
            >
              View all <ChevronRight size={11} />
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {postings.slice(0, 3).map(p => (
              <Link key={p.id} to={`/opportunities/postings/${p.id}`}
                className="block px-4 py-3 hover:bg-[#f8fafc] transition-colors group"
              >
                <p className="text-[12.5px] font-medium text-[#1e293b] group-hover:text-blue-600 transition-colors line-clamp-1">
                  {p.title}
                </p>
                {p.deadline && (
                  <p className="flex items-center gap-1 text-[11.5px] text-[#94a3b8] mt-0.5">
                    <Calendar size={10} />
                    {new Date(p.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Active in Countries */}
      {countries.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100">
            <h3 className="text-[13px] font-semibold text-[#0f172a]">Active in Countries</h3>
          </div>
          <div className="px-4 py-3">
            <div className="flex flex-wrap gap-1.5">
              {countries.slice(0, COUNTRIES_SHOWN).map(c => (
                <span key={c} className="text-[12px] text-[#475569] bg-gray-100 px-2.5 py-1 rounded-md">
                  {c}
                </span>
              ))}
              {countries.length > COUNTRIES_SHOWN && (
                <span className="text-[12px] text-[#94a3b8] bg-gray-100 px-2.5 py-1 rounded-md">
                  +{countries.length - COUNTRIES_SHOWN} more
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Popular Topics */}
      {popularTopics.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100">
            <h3 className="text-[13px] font-semibold text-[#0f172a]">Popular Topics</h3>
          </div>
          <div className="px-4 py-3">
            <div className="flex flex-wrap gap-1.5">
              {popularTopics.map(topic => (
                <span key={topic} className="text-[12px] text-[#475569] bg-gray-100 px-2.5 py-1 rounded-md">
                  #{topic}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );

  // ── Render ─────────────────────────────────────
  return (
    <div className="-m-3 md:-m-5 bg-white">

      {/* Back nav */}
      <div className="px-3 pt-4 pb-3">
        <Link to="/opportunities/orgs"
          className="inline-flex items-center gap-1.5 text-[12.5px] text-[#64748b] hover:text-[#1e293b] transition-colors"
        >
          <ArrowLeft size={13} />
          Back to organisations
        </Link>
      </div>

      {/* ── Hero card ─────────────────────────────── */}
      <div className="px-3 mb-0">
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">

          {/* Cover */}
          <div className="h-[110px] overflow-hidden">
            {org.cover_image_url ? (
              <img src={org.cover_image_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className={`w-full h-full bg-gradient-to-br ${orgGradient(org.name)}`} />
            )}
          </div>

          {/* Profile body */}
          <div className="px-5 pb-5">
            <div className="flex items-start justify-between gap-4">

              {/* Logo + identity */}
              <div className="flex items-end gap-3">
                {/* Logo — overlaps cover */}
                <div className="-mt-5 shrink-0">
                  {org.logo_url ? (
                    <img
                      src={org.logo_url}
                      alt=""
                      className="w-[52px] h-[52px] rounded-xl object-cover ring-4 ring-white"
                    />
                  ) : (
                    <div className={`w-[52px] h-[52px] rounded-xl bg-gradient-to-br ${orgGradient(org.name)} flex items-center justify-center ring-4 ring-white`}>
                      <span className="text-[16px] font-extrabold text-white leading-none">
                        {orgAbbr(org.name)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Name + meta */}
                <div className="pb-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-[17px] font-bold text-[#0f172a] leading-tight">
                      {org.name}
                    </h1>
                    {org.status === 'approved' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        <CheckCircle size={10} />
                        Verified
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    {org.category_name && (
                      <span className="text-[12px] text-[#64748b]">{org.category_name}</span>
                    )}
                    {org.category_name && (org.city || org.country) && (
                      <span className="text-[#cbd5e1] select-none">·</span>
                    )}
                    {(org.city || org.country) && (
                      <span className="flex items-center gap-1 text-[12px] text-[#64748b]">
                        <MapPin size={11} className="text-[#94a3b8]" />
                        {[org.city, org.country].filter(Boolean).join(', ')}
                      </span>
                    )}
                    {org.website && (
                      <>
                        <span className="text-[#cbd5e1] select-none">·</span>
                        <a href={org.website} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-1 text-[12px] text-blue-600 hover:text-blue-700 transition-colors"
                        >
                          <Globe size={11} />
                          Website
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              {user && (
                <div className="flex items-center gap-2 pt-3 shrink-0">
                  <button
                    onClick={handleFollow}
                    disabled={busy}
                    className={[
                      'px-4 py-1.5 rounded-lg text-[13px] font-semibold transition-colors',
                      org.is_following
                        ? 'border border-gray-300 text-[#374151] hover:bg-gray-50'
                        : 'bg-[#0f172a] text-white hover:bg-[#1e293b]',
                    ].join(' ')}
                  >
                    {org.is_following ? 'Following' : 'Follow'}
                  </button>
                  <button
                    onClick={() => toast.info('Messaging coming soon')}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[13px] font-medium border border-gray-300 text-[#374151] hover:bg-gray-50 transition-colors"
                  >
                    <MessageSquare size={13} />
                    Message
                  </button>
                  <button className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-[#64748b] hover:bg-gray-50 transition-colors">
                    <MoreHorizontal size={15} />
                  </button>
                </div>
              )}
            </div>

            {/* Description */}
            {org.description && (
              <p className="text-[13px] text-[#475569] leading-relaxed mt-3 max-w-2xl">
                {org.description}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ── Tab bar ───────────────────────────────── */}
      <div className="bg-white border-b border-gray-200 mb-4">
        <div className="flex px-3">
            {TABS.map(({ key, label, icon, count }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={[
                  'flex items-center gap-1.5 px-3 py-2.5 text-[12.5px] font-medium border-b-2 -mb-px transition-colors whitespace-nowrap',
                  tab === key
                    ? 'border-[#0f172a] text-[#0f172a]'
                    : 'border-transparent text-[#64748b] hover:text-[#1e293b]',
                ].join(' ')}
              >
                {icon}
                {label}
                {count !== undefined && (
                  <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-medium ${
                    tab === key ? 'bg-[#f1f5f9] text-[#0f172a]' : 'bg-gray-100 text-[#64748b]'
                  }`}>
                    {fmtNum(count)}
                  </span>
                )}
              </button>
            ))}
        </div>
      </div>

      {/* ── Main content + sidebar ────────────────── */}
      <div className="px-3 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-[2fr_0.75fr] gap-4 items-start">

          {/* Left: main content */}
          <div className="min-w-0">
            {(tab === 'overview' || tab === 'posts') && feedContent}
            {tab === 'opportunities' && postingsContent}
            {tab === 'events' && eventsContent}
            {tab === 'about' && aboutContent}
            {tab === 'members' && membersContent}
          </div>

          {/* Right: sidebar */}
          <div>{sidebar}</div>
        </div>
      </div>

      {/* Modals */}
      {(showCreate || editPost) && (
        <CreatePostModal
          mode={editPost ? 'edit' : 'create'}
          initial={editPost ?? undefined}
          onClose={() => { setEditPost(null); setShowCreate(false); }}
          onSaved={handlePostSaved}
        />
      )}
    </div>
  );
}
