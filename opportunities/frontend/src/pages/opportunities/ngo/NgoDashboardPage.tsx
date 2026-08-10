import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit3, Trash2, Users, ChevronDown, ChevronUp, Building2 } from 'lucide-react';
import { opportunitiesApi, type OppOrg, type OppPosting, type OppApplication } from '../../../api/opportunities';
import { useToast } from '../../../context/ToastContext';

type Tab = 'postings' | 'org';

function StatusBadge({ status }: { status: OppPosting['status'] }) {
  const map = {
    draft:     'bg-gray-100 text-gray-600',
    published: 'bg-green-50 text-green-700 border border-green-200',
    closed:    'bg-red-50 text-red-600 border border-red-200',
  };
  return <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${map[status]}`}>{status}</span>;
}

function AppStatusBadge({ status }: { status: OppApplication['status'] }) {
  const map: Record<OppApplication['status'], string> = {
    submitted: 'bg-blue-50 text-blue-700 border-blue-200',
    reviewing: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    accepted:  'bg-green-50 text-green-700 border-green-200',
    rejected:  'bg-red-50 text-red-600 border-red-200',
    withdrawn: 'bg-gray-50 text-gray-500 border-gray-200',
  };
  return <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${map[status]}`}>{status}</span>;
}

function PostingRow({ posting, onDelete, onStatusChange }: {
  posting: OppPosting;
  onDelete: (id: number) => void;
  onStatusChange: (id: number, status: OppPosting['status']) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [apps, setApps] = useState<OppApplication[]>([]);
  const [appsLoading, setAppsLoading] = useState(false);
  const toast = useToast();

  const loadApps = async () => {
    if (apps.length > 0 || appsLoading) { setExpanded(!expanded); return; }
    setAppsLoading(true);
    try {
      const data = await opportunitiesApi.ngoPostingApplications(posting.id);
      setApps(data);
    } catch {
      toast.error('Failed to load applications');
    } finally {
      setAppsLoading(false);
      setExpanded(true);
    }
  };

  const handleAppStatus = async (appId: number, status: OppApplication['status']) => {
    try {
      await opportunitiesApi.ngoUpdateApplicationStatus(appId, status);
      setApps(prev => prev.map(a => a.id === appId ? { ...a, status } : a));
    } catch {
      toast.error('Failed to update status');
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="flex items-center gap-3 p-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[14px] font-semibold text-gray-900 truncate">{posting.title}</span>
            <StatusBadge status={posting.status} />
          </div>
          {posting.deadline && (
            <p className="text-[12px] text-gray-400">
              Deadline: {new Date(posting.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* Status quick-switch */}
          <select
            value={posting.status}
            onChange={e => onStatusChange(posting.id, e.target.value as OppPosting['status'])}
            className="text-[12px] border border-gray-200 rounded-lg px-2 py-1 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="closed">Closed</option>
          </select>

          <Link
            to={`/opportunities/ngo/postings/${posting.id}`}
            className="p-1.5 rounded-lg text-gray-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
            title="Edit posting"
          >
            <Edit3 size={15} />
          </Link>

          <button
            onClick={loadApps}
            className="flex items-center gap-1 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            title="View applications"
          >
            <Users size={15} />
            <span className="text-[12px]">{posting.application_count}</span>
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          <button
            onClick={() => {
              if (confirm(`Delete "${posting.title}"?`)) onDelete(posting.id);
            }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
            title="Delete"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Applications panel */}
      {expanded && (
        <div className="border-t border-gray-100 bg-gray-50 px-4 py-3">
          {appsLoading ? (
            <p className="text-[13px] text-gray-400">Loading…</p>
          ) : apps.length === 0 ? (
            <p className="text-[13px] text-gray-400">No applications yet.</p>
          ) : (
            <div className="space-y-2">
              {apps.map(app => (
                <div key={app.id} className="flex items-center justify-between bg-white rounded-lg border border-gray-100 px-3 py-2">
                  <div>
                    <span className="text-[13px] font-medium text-gray-900">
                      {app.applicant.first_name} {app.applicant.last_name}
                    </span>
                    <span className="text-[12px] text-gray-400 ml-2">@{app.applicant.username}</span>
                    <p className="text-[11.5px] text-gray-400 mt-0.5">
                      Applied {new Date(app.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <AppStatusBadge status={app.status} />
                    <select
                      value={app.status}
                      onChange={e => handleAppStatus(app.id, e.target.value as OppApplication['status'])}
                      className="text-[11.5px] border border-gray-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="submitted">Submitted</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="accepted">Accepted</option>
                      <option value="rejected">Rejected</option>
                      <option value="withdrawn">Withdrawn</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function OrgTab({ org, onOrgUpdated }: { org: OppOrg | null; onOrgUpdated: (o: OppOrg) => void }) {
  const toast = useToast();
  const [name, setName]           = useState(org?.name ?? '');
  const [description, setDesc]    = useState(org?.description ?? '');
  const [website, setWebsite]     = useState(org?.website ?? '');
  const [country, setCountry]     = useState(org?.country ?? '');
  const [city, setCity]           = useState(org?.city ?? '');
  const [saving, setSaving]       = useState(false);

  useEffect(() => {
    if (org) { setName(org.name); setDesc(org.description); setWebsite(org.website); setCountry(org.country); setCity(org.city); }
  }, [org]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', name);
      fd.append('description', description);
      fd.append('website', website);
      fd.append('country', country);
      fd.append('city', city);
      const updated = org
        ? await opportunitiesApi.updateOrg(fd)
        : await opportunitiesApi.createOrg(fd);
      onOrgUpdated(updated);
      toast.success(org ? 'Organisation updated' : 'Organisation created');
    } catch (err: unknown) {
      toast.error((err as { message?: string })?.message ?? 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = "w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 bg-gray-50";

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
      <h2 className="text-[16px] font-semibold text-gray-900">{org ? 'Organisation details' : 'Create your organisation'}</h2>
      {org && (
        <div className="flex items-center gap-2 py-2 px-3 bg-gray-50 rounded-lg border border-gray-100">
          <span className="text-[12px] text-gray-500">Status:</span>
          <span className={`text-[12px] font-medium ${org.status === 'approved' ? 'text-green-700' : org.status === 'rejected' ? 'text-red-600' : 'text-yellow-600'}`}>
            {org.status.charAt(0).toUpperCase() + org.status.slice(1)}
          </span>
          {org.status === 'pending' && (
            <span className="text-[11.5px] text-gray-400">— your organisation is under review</span>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[12.5px] font-medium text-gray-700 mb-1.5">Organisation name *</label>
          <input required value={name} onChange={e => setName(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="block text-[12.5px] font-medium text-gray-700 mb-1.5">Website</label>
          <input type="url" value={website} onChange={e => setWebsite(e.target.value)} placeholder="https://" className={inputCls} />
        </div>
        <div>
          <label className="block text-[12.5px] font-medium text-gray-700 mb-1.5">Country *</label>
          <input required value={country} onChange={e => setCountry(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="block text-[12.5px] font-medium text-gray-700 mb-1.5">City</label>
          <input value={city} onChange={e => setCity(e.target.value)} className={inputCls} />
        </div>
      </div>
      <div>
        <label className="block text-[12.5px] font-medium text-gray-700 mb-1.5">Description</label>
        <textarea rows={4} value={description} onChange={e => setDesc(e.target.value)} className={inputCls} />
      </div>
      <button
        type="submit"
        disabled={saving}
        className="px-5 py-2 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
      >
        {saving ? 'Saving…' : org ? 'Save changes' : 'Create organisation'}
      </button>
    </form>
  );
}

export default function NgoDashboardPage() {
  const toast = useToast();
  const [tab, setTab]             = useState<Tab>('postings');
  const [org, setOrg]             = useState<OppOrg | null | undefined>(undefined);
  const [postings, setPostings]   = useState<OppPosting[]>([]);
  const [loadingOrg, setLoadingOrg]     = useState(true);
  const [loadingPostings, setLoadingPostings] = useState(true);

  useEffect(() => {
    opportunitiesApi.myOrg()
      .then(o => setOrg(o))
      .catch(() => setOrg(null))
      .finally(() => setLoadingOrg(false));
    opportunitiesApi.ngoPostings()
      .then(setPostings)
      .catch(() => {})
      .finally(() => setLoadingPostings(false));
  }, []);

  const handleDelete = async (id: number) => {
    try {
      await opportunitiesApi.ngoDeletePosting(id);
      setPostings(prev => prev.filter(p => p.id !== id));
      toast.success('Posting deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleStatusChange = async (id: number, status: OppPosting['status']) => {
    try {
      const fd = new FormData();
      fd.append('status', status);
      await opportunitiesApi.ngoUpdatePosting(id, fd);
      setPostings(prev => prev.map(p => p.id === id ? { ...p, status } : p));
    } catch {
      toast.error('Failed to update status');
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f8f8]">
      <div className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 size={20} className="text-primary-600" />
            <h1 className="text-[22px] font-bold text-gray-900">NGO Dashboard</h1>
          </div>
          {org?.status === 'approved' && (
            <Link
              to="/opportunities/ngo/postings/new"
              className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Plus size={15} />
              New posting
            </Link>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1 mb-6 w-fit">
          {(['postings', 'org'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={[
                'px-4 py-1.5 rounded-md text-[13px] font-medium transition-colors',
                tab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700',
              ].join(' ')}
            >
              {t === 'postings' ? 'My Postings' : 'Organisation'}
            </button>
          ))}
        </div>

        {tab === 'org' && (
          loadingOrg ? (
            <div className="bg-white rounded-xl border border-gray-200 h-64 animate-pulse" />
          ) : (
            <OrgTab org={org ?? null} onOrgUpdated={updated => setOrg(updated)} />
          )
        )}

        {tab === 'postings' && (
          loadingPostings ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-gray-200 h-20 animate-pulse" />
              ))}
            </div>
          ) : !org ? (
            <div className="bg-white rounded-xl border border-gray-200 py-12 text-center">
              <Building2 size={32} className="mx-auto text-gray-300 mb-3" />
              <p className="text-[15px] font-medium text-gray-500 mb-1">No organisation yet</p>
              <p className="text-[13px] text-gray-400 mb-5">Create your organisation profile first to start posting opportunities.</p>
              <button
                onClick={() => setTab('org')}
                className="inline-block px-5 py-2 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors"
              >
                Set up organisation
              </button>
            </div>
          ) : org.status !== 'approved' ? (
            <div className="bg-white rounded-xl border border-gray-200 py-10 text-center">
              <p className="text-[15px] font-medium text-gray-600">
                Your organisation is <strong>{org.status}</strong>. You can post opportunities once approved.
              </p>
            </div>
          ) : postings.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 py-12 text-center">
              <p className="text-[15px] font-medium text-gray-500 mb-4">No postings yet.</p>
              <Link
                to="/opportunities/ngo/postings/new"
                className="inline-flex items-center gap-2 px-5 py-2 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors"
              >
                <Plus size={15} />
                Create your first posting
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {postings.map(p => (
                <PostingRow
                  key={p.id}
                  posting={p}
                  onDelete={handleDelete}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
