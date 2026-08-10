import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Calendar, Bookmark, BookmarkCheck, Building2, CheckCircle2, AlertCircle } from 'lucide-react';
import { opportunitiesApi, type OppPosting, type OppFieldConfig, type OppFieldValue } from '../../api/opportunities';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

function FieldInput({ field, value, onChange }: {
  field: OppFieldConfig;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const cls = "w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 bg-gray-50";

  switch (field.field_type) {
    case 'textarea':
      return <textarea rows={3} value={String(value ?? '')} onChange={e => onChange(e.target.value)} placeholder={field.placeholder} className={cls} />;
    case 'number':
      return <input type="number" value={String(value ?? '')} onChange={e => onChange(e.target.value)} placeholder={field.placeholder} className={cls} />;
    case 'url':
      return <input type="url" value={String(value ?? '')} onChange={e => onChange(e.target.value)} placeholder={field.placeholder} className={cls} />;
    case 'boolean':
      return (
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={Boolean(value)} onChange={e => onChange(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500" />
          <span className="text-sm text-gray-600">{field.label}</span>
        </label>
      );
    case 'select':
      return (
        <select value={String(value ?? '')} onChange={e => onChange(e.target.value)} className={cls}>
          <option value="">Select…</option>
          {field.options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    case 'multiselect': {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      const toggle = (opt: string) => onChange(
        selected.includes(opt) ? selected.filter(s => s !== opt) : [...selected, opt]
      );
      return (
        <div className="flex flex-wrap gap-2">
          {field.options.map(o => (
            <button
              key={o}
              type="button"
              onClick={() => toggle(o)}
              className={[
                'px-3 py-1 text-[12.5px] rounded-full border transition-colors',
                selected.includes(o)
                  ? 'bg-primary-600 text-white border-primary-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-primary-300',
              ].join(' ')}
            >
              {o}
            </button>
          ))}
        </div>
      );
    }
    default:
      return <input type="text" value={String(value ?? '')} onChange={e => onChange(e.target.value)} placeholder={field.placeholder} className={cls} />;
  }
}

export default function PostingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [posting, setPosting]       = useState<OppPosting | null>(null);
  const [loading, setLoading]       = useState(true);
  const [showApply, setShowApply]   = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving]         = useState(false);
  const [coverLetter, setCoverLetter] = useState('');
  const [fieldValues, setFieldValues] = useState<Record<number, unknown>>({});

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    opportunitiesApi.postingDetail(Number(id))
      .then(setPosting)
      .catch(() => toast.error('Posting not found'))
      .finally(() => setLoading(false));
  }, [id, toast]);

  const handleSaveToggle = async () => {
    if (!posting || saving) return;
    setSaving(true);
    try {
      if (posting.is_saved) {
        await opportunitiesApi.unsavePosting(posting.id);
        setPosting({ ...posting, is_saved: false });
      } else {
        await opportunitiesApi.savePosting(posting.id);
        setPosting({ ...posting, is_saved: true });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!posting || submitting) return;
    setSubmitting(true);
    try {
      const fvs: OppFieldValue[] = Object.entries(fieldValues).map(([fid, val]) => ({
        field: Number(fid),
        value: val,
      }));
      await opportunitiesApi.applyToPosting(posting.id, { cover_letter: coverLetter, field_values: fvs });
      setPosting({ ...posting, has_applied: true });
      setShowApply(false);
      toast.success('Application submitted!');
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message ?? 'Failed to submit application';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f8f8] p-6 animate-pulse">
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 h-64" />
          <div className="bg-white rounded-xl border border-gray-200 h-48" />
        </div>
      </div>
    );
  }

  if (!posting) {
    return (
      <div className="min-h-screen bg-[#f8f8f8] flex items-center justify-center">
        <p className="text-gray-500">Posting not found.</p>
      </div>
    );
  }

  const deadlinePassed = posting.deadline && new Date(posting.deadline) < new Date();
  const deadlineSoon   = posting.deadline && !deadlinePassed &&
    new Date(posting.deadline).getTime() - Date.now() < 7 * 86400_000;

  return (
    <div className="min-h-screen bg-[#f8f8f8] pb-12">
      {/* Back */}
      <div className="bg-white border-b border-gray-200 px-4 py-3">
        <div className="max-w-2xl mx-auto">
          <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-[13px] text-gray-500 hover:text-gray-700 transition-colors">
            <ArrowLeft size={14} />
            Back
          </button>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {/* Cover */}
        {posting.cover_image_url && (
          <img src={posting.cover_image_url} alt={posting.title} className="w-full h-52 object-cover rounded-xl border border-gray-200" />
        )}

        {/* Main card */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          {/* Org row */}
          <Link to={`/opportunities/orgs/${posting.organization.slug}`} className="flex items-center gap-2 mb-3 w-fit group">
            {posting.organization.logo_url ? (
              <img src={posting.organization.logo_url} alt="" className="w-7 h-7 rounded-md object-cover border border-gray-100" />
            ) : (
              <div className="w-7 h-7 rounded-md bg-primary-100 flex items-center justify-center text-primary-700 text-[11px] font-bold">
                {posting.organization.name[0]?.toUpperCase()}
              </div>
            )}
            <span className="text-[12.5px] text-gray-500 group-hover:text-primary-600 transition-colors flex items-center gap-1">
              <Building2 size={11} />
              {posting.organization.name}
            </span>
          </Link>

          <div className="flex items-start justify-between gap-3">
            <h1 className="text-[22px] font-bold text-gray-900 leading-tight flex-1">{posting.title}</h1>
            {user && (
              <button onClick={handleSaveToggle} disabled={saving} className="shrink-0 mt-1 text-gray-400 hover:text-primary-600 transition-colors">
                {posting.is_saved
                  ? <BookmarkCheck size={20} className="text-primary-600" />
                  : <Bookmark size={20} />
                }
              </button>
            )}
          </div>

          {/* Meta */}
          <div className="flex flex-wrap gap-3 mt-3">
            {(posting.city || posting.country) && (
              <span className="flex items-center gap-1 text-[13px] text-gray-400">
                <MapPin size={13} />
                {[posting.city, posting.country].filter(Boolean).join(', ')}
              </span>
            )}
            {posting.deadline && (
              <span className={`flex items-center gap-1 text-[13px] font-medium ${
                deadlinePassed ? 'text-red-500' : deadlineSoon ? 'text-orange-500' : 'text-gray-400'
              }`}>
                <Calendar size={13} />
                {deadlinePassed ? 'Deadline passed: ' : 'Deadline: '}
                {new Date(posting.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            )}
            {posting.category && (
              <span className="text-[12px] bg-primary-50 text-primary-700 border border-primary-100 px-2.5 py-0.5 rounded-full font-medium">
                {posting.category.name}
              </span>
            )}
          </div>

          {/* Summary */}
          {posting.summary && (
            <p className="mt-4 text-[14px] text-gray-600 leading-relaxed font-medium">{posting.summary}</p>
          )}

          {/* Description */}
          {posting.description && (
            <div
              className="mt-4 text-[14px] text-gray-700 leading-relaxed rich-body"
              dangerouslySetInnerHTML={{ __html: posting.description }}
            />
          )}

          {/* CTA */}
          <div className="mt-6 pt-5 border-t border-gray-100">
            {posting.has_applied ? (
              <div className="flex items-center gap-2 text-green-700">
                <CheckCircle2 size={18} />
                <span className="text-[14px] font-medium">You have applied to this posting</span>
              </div>
            ) : deadlinePassed ? (
              <div className="flex items-center gap-2 text-red-500">
                <AlertCircle size={18} />
                <span className="text-[14px] font-medium">This posting is no longer accepting applications</span>
              </div>
            ) : !user ? (
              <Link
                to="/login"
                className="inline-block px-5 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors"
              >
                Sign in to apply
              </Link>
            ) : (
              <button
                onClick={() => setShowApply(true)}
                className="px-5 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors"
              >
                Apply now
              </button>
            )}
          </div>
        </div>

        {/* Apply form */}
        {showApply && (
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-[16px] font-semibold text-gray-900 mb-4">Your Application</h2>
            <form onSubmit={handleApply} className="space-y-5">
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Cover letter <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <textarea
                  rows={5}
                  value={coverLetter}
                  onChange={e => setCoverLetter(e.target.value)}
                  placeholder="Tell the organisation why you're a great fit…"
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-500 bg-gray-50 resize-none"
                />
              </div>

              {(posting.fields_config ?? []).map(field => (
                <div key={field.id}>
                  <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </label>
                  <FieldInput
                    field={field}
                    value={fieldValues[field.id] ?? ''}
                    onChange={v => setFieldValues(prev => ({ ...prev, [field.id]: v }))}
                  />
                </div>
              ))}

              <div className="flex gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Submitting…' : 'Submit application'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowApply(false)}
                  className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
