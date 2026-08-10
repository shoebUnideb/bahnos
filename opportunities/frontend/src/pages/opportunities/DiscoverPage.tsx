import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Calendar, Bookmark, BookmarkCheck, Building2, Tag, X } from 'lucide-react';
import { opportunitiesApi, type OppPosting, type OppCategory } from '../../api/opportunities';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

function PostingCard({ posting, onSaveToggle }: { posting: OppPosting; onSaveToggle: (id: number, saved: boolean) => void }) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user || saving) return;
    setSaving(true);
    try {
      if (posting.is_saved) {
        await opportunitiesApi.unsavePosting(posting.id);
        onSaveToggle(posting.id, false);
      } else {
        await opportunitiesApi.savePosting(posting.id);
        onSaveToggle(posting.id, true);
      }
    } finally {
      setSaving(false);
    }
  };

  const deadlineSoon = posting.deadline
    ? new Date(posting.deadline).getTime() - Date.now() < 7 * 86400_000
    : false;

  return (
    <Link to={`/opportunities/postings/${posting.id}`} className="block">
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow group">
        {posting.cover_image_url && (
          <img
            src={posting.cover_image_url}
            alt={posting.title}
            className="w-full h-36 object-cover rounded-t-xl"
          />
        )}
        <div className="p-4 space-y-2">
          {/* Header row */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {posting.organization.logo_url ? (
                <img src={posting.organization.logo_url} alt="" className="w-7 h-7 rounded-md object-cover shrink-0 border border-gray-100" />
              ) : (
                <div className="w-7 h-7 rounded-md bg-primary-100 flex items-center justify-center text-primary-700 text-[11px] font-bold shrink-0">
                  {posting.organization.name[0]?.toUpperCase()}
                </div>
              )}
              <Link
                to={`/opportunities/orgs/${posting.organization.slug}`}
                onClick={e => e.stopPropagation()}
                className="text-[11.5px] text-gray-500 hover:text-primary-600 transition-colors truncate"
              >
                {posting.organization.name}
              </Link>
            </div>
            {user && (
              <button
                onClick={handleSave}
                disabled={saving}
                className="shrink-0 text-gray-400 hover:text-primary-600 transition-colors"
                title={posting.is_saved ? 'Unsave' : 'Save'}
              >
                {posting.is_saved
                  ? <BookmarkCheck size={16} className="text-primary-600" />
                  : <Bookmark size={16} />
                }
              </button>
            )}
          </div>

          {/* Title */}
          <h3 className="text-[14px] font-semibold text-gray-900 leading-snug line-clamp-2 group-hover:text-primary-700 transition-colors">
            {posting.title}
          </h3>

          {posting.summary && (
            <p className="text-[12.5px] text-gray-500 line-clamp-2 leading-relaxed">{posting.summary}</p>
          )}

          {/* Meta */}
          <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
            {(posting.city || posting.country) && (
              <span className="flex items-center gap-1 text-[11.5px] text-gray-400">
                <MapPin size={11} />
                {[posting.city, posting.country].filter(Boolean).join(', ')}
              </span>
            )}
            {posting.deadline && (
              <span className={`flex items-center gap-1 text-[11.5px] ${deadlineSoon ? 'text-orange-500 font-medium' : 'text-gray-400'}`}>
                <Calendar size={11} />
                {new Date(posting.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            )}
            {posting.category && (
              <span className="flex items-center gap-1 text-[11.5px] text-gray-400">
                <Tag size={11} />
                {posting.category.name}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function DiscoverPage() {
  const toast = useToast();
  const [postings, setPostings]   = useState<OppPosting[]>([]);
  const [categories, setCategories] = useState<OppCategory[]>([]);
  const [loading, setLoading]     = useState(true);
  const [q, setQ]                 = useState('');
  const [search, setSearch]       = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [country, setCountry]     = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await opportunitiesApi.postings({
        q: search || undefined,
        category: categoryId,
        country: country || undefined,
      });
      setPostings(data);
    } catch {
      toast.error('Failed to load postings');
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, country, toast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    opportunitiesApi.categories().then(setCategories).catch(() => {});
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(q);
  };

  const handleSaveToggle = (id: number, saved: boolean) => {
    setPostings(prev => prev.map(p => p.id === id ? { ...p, is_saved: saved } : p));
  };

  const clearFilters = () => {
    setQ(''); setSearch(''); setCategoryId(undefined); setCountry('');
  };

  const hasFilters = search || categoryId || country;

  return (
    <div className="min-h-screen bg-[#f8f8f8]">
      {/* Top search bar */}
      <div className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-[22px] font-bold text-gray-900 mb-3">Discover Opportunities</h1>
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="Search postings…"
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6 flex gap-6">
        {/* Sidebar filters */}
        <aside className="w-52 shrink-0 space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-4">
            <p className="text-[12px] font-semibold text-gray-500 uppercase tracking-wider">Filters</p>

            {/* Category */}
            <div>
              <label className="block text-[12px] font-medium text-gray-700 mb-1.5">Category</label>
              <select
                value={categoryId ?? ''}
                onChange={e => setCategoryId(e.target.value ? Number(e.target.value) : undefined)}
                className="w-full text-sm border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500 bg-gray-50"
              >
                <option value="">All categories</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            {/* Country */}
            <div>
              <label className="block text-[12px] font-medium text-gray-700 mb-1.5">Country</label>
              <input
                value={country}
                onChange={e => setCountry(e.target.value)}
                placeholder="e.g. Hungary"
                className="w-full text-sm border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500 bg-gray-50"
              />
            </div>

            {hasFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1.5 text-[12px] text-gray-500 hover:text-gray-700 transition-colors"
              >
                <X size={12} />
                Clear filters
              </button>
            )}
          </div>

          <Link
            to="/opportunities/orgs"
            className="flex items-center gap-2 px-3 py-2.5 bg-white rounded-xl border border-gray-200 text-[13px] font-medium text-gray-700 hover:bg-gray-50 hover:text-primary-600 transition-colors"
          >
            <Building2 size={15} className="text-primary-500" />
            Browse Organisations
          </Link>
        </aside>

        {/* Results */}
        <main className="flex-1">
          <div className="flex items-center justify-between mb-4">
            <p className="text-[13px] text-gray-500">
              {loading ? 'Loading…' : `${postings.length} posting${postings.length !== 1 ? 's' : ''} found`}
            </p>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-gray-200 h-48 animate-pulse" />
              ))}
            </div>
          ) : postings.length === 0 ? (
            <div className="text-center py-16">
              <Search size={32} className="mx-auto text-gray-300 mb-3" />
              <p className="text-[15px] font-medium text-gray-500">No postings found</p>
              <p className="text-[13px] text-gray-400 mt-1">Try different filters or check back later</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {postings.map(p => (
                <PostingCard key={p.id} posting={p} onSaveToggle={handleSaveToggle} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
