import { useState, useEffect, type FormEvent } from 'react';
import {
  Plus, Pencil, Trash2, CheckCircle2, XCircle, Clock, Eye,
  ChevronDown, GripVertical, FileText, X, Link2,
} from 'lucide-react';
import { opportunitiesApi, type OrgApplyField, type OrgApplySubmission } from '../../api/opportunities';
import { useToast } from '../../context/ToastContext';

// ── Status helpers ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; icon: React.ReactNode; bg: string; text: string; border: string }> = {
  pending:   { label: 'Pending',   icon: <Clock size={12} />,         bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200' },
  reviewing: { label: 'Reviewing', icon: <Eye size={12} />,           bg: 'bg-blue-50',    text: 'text-blue-700',    border: 'border-blue-200' },
  approved:  { label: 'Approved',  icon: <CheckCircle2 size={12} />,  bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  rejected:  { label: 'Rejected',  icon: <XCircle size={12} />,       bg: 'bg-red-50',     text: 'text-red-700',     border: 'border-red-200' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${cfg.bg} ${cfg.text} ${cfg.border}`}>
      {cfg.icon}{cfg.label}
    </span>
  );
}

// ── Field editor modal ───────────────────────────────────────────────────────

const FIELD_TYPES = [
  { value: 'text',     label: 'Short text' },
  { value: 'textarea', label: 'Long text' },
  { value: 'url',      label: 'URL' },
  { value: 'select',   label: 'Single select' },
];

interface FieldFormState {
  label: string;
  field_type: OrgApplyField['field_type'];
  options: string;
  placeholder: string;
  help_text: string;
  required: boolean;
  order: number;
}

function FieldModal({
  field,
  onSave,
  onClose,
}: {
  field: OrgApplyField | null;
  onSave: (data: Omit<OrgApplyField, 'id'>) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState<FieldFormState>({
    label:       field?.label ?? '',
    field_type:  field?.field_type ?? 'text',
    options:     (field?.options ?? []).join('\n'),
    placeholder: field?.placeholder ?? '',
    help_text:   field?.help_text ?? '',
    required:    field?.required ?? true,
    order:       field?.order ?? 0,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const options = form.field_type === 'select'
        ? form.options.split('\n').map(s => s.trim()).filter(Boolean)
        : [];
      await onSave({
        label:       form.label.trim(),
        field_type:  form.field_type,
        options,
        placeholder: form.placeholder.trim(),
        help_text:   form.help_text.trim(),
        required:    form.required,
        order:       Number(form.order),
      });
    } catch (err: unknown) {
      setError((err as { message?: string })?.message ?? 'Save failed.');
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-3.5 py-2.5 text-[13px] bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 focus:bg-white focus:border-transparent transition-all';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-[480px] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <p className="text-[15px] font-bold text-gray-900">
            {field ? 'Edit field' : 'New field'}
          </p>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[12.5px] text-red-700">{error}</div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-1.5">Label *</label>
            <input
              type="text"
              required
              value={form.label}
              onChange={e => setForm(p => ({ ...p, label: e.target.value }))}
              className={inputCls}
              placeholder="e.g. Organisation name"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-1.5">Type</label>
              <div className="relative">
                <select
                  value={form.field_type}
                  onChange={e => setForm(p => ({ ...p, field_type: e.target.value as OrgApplyField['field_type'] }))}
                  className={`${inputCls} appearance-none pr-8`}
                >
                  {FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-1.5">Order</label>
              <input
                type="number"
                min={0}
                value={form.order}
                onChange={e => setForm(p => ({ ...p, order: Number(e.target.value) }))}
                className={inputCls}
              />
            </div>
          </div>

          {form.field_type === 'select' && (
            <div>
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-1.5">Options (one per line)</label>
              <textarea
                rows={4}
                value={form.options}
                onChange={e => setForm(p => ({ ...p, options: e.target.value }))}
                className={`${inputCls} resize-none`}
                placeholder="Option A&#10;Option B&#10;Option C"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-1.5">Placeholder</label>
            <input
              type="text"
              value={form.placeholder}
              onChange={e => setForm(p => ({ ...p, placeholder: e.target.value }))}
              className={inputCls}
              placeholder="Optional hint text shown in the field"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-1.5">Help text</label>
            <input
              type="text"
              value={form.help_text}
              onChange={e => setForm(p => ({ ...p, help_text: e.target.value }))}
              className={inputCls}
              placeholder="Optional guidance shown below the label"
            />
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.required}
              onChange={e => setForm(p => ({ ...p, required: e.target.checked }))}
              className="w-4 h-4 accent-primary-600 rounded"
            />
            <span className="text-[13px] font-medium text-gray-700">Required field</span>
          </label>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-gray-200 rounded-xl text-[13px] font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[13px] font-bold rounded-xl shadow-sm shadow-primary-200/60 transition-colors"
            >
              {saving ? 'Saving…' : 'Save field'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Review modal ─────────────────────────────────────────────────────────────

function ReviewModal({
  sub,
  onSave,
  onClose,
}: {
  sub: OrgApplySubmission;
  onSave: (status: string, note: string) => Promise<void>;
  onClose: () => void;
}) {
  const [status, setStatus]   = useState(sub.status);
  const [note, setNote]       = useState(sub.review_note ?? '');
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState('');

  const handleSave = async () => {
    setError('');
    setSaving(true);
    try {
      await onSave(status, note);
    } catch (err: unknown) {
      setError((err as { message?: string })?.message ?? 'Failed to save.');
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-3.5 py-2.5 text-[13px] bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 focus:bg-white focus:border-transparent transition-all';

  const applicantName = sub.applicant_name || sub.applicant_email;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 py-8 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-[560px]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <p className="text-[15px] font-bold text-gray-900">Review Application</p>
            <p className="text-[12px] text-gray-400 mt-0.5">{applicantName} · {sub.applicant_email}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
            <X size={15} />
          </button>
        </div>

        {/* Answers */}
        <div className="px-6 py-4 border-b border-gray-100 space-y-4 max-h-80 overflow-y-auto">
          {sub.answers.map((ans, i) => (
            <div key={i}>
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-1">{ans.field_label}</p>
              <p className="text-[13.5px] text-gray-800 leading-relaxed">
                {typeof ans.value === 'string' ? ans.value : JSON.stringify(ans.value) || '—'}
              </p>
            </div>
          ))}
          {sub.answers.length === 0 && (
            <p className="text-[13px] text-gray-400">No answers submitted.</p>
          )}
        </div>

        {/* Review form */}
        <div className="px-6 py-5 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[12.5px] text-red-700">{error}</div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-2">Status</label>
            <div className="grid grid-cols-4 gap-2">
              {(['pending', 'reviewing', 'approved', 'rejected'] as const).map(s => {
                const cfg = STATUS_CONFIG[s];
                const active = status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className={[
                      'flex flex-col items-center gap-1 py-2.5 rounded-xl border text-[11.5px] font-semibold transition-all',
                      active
                        ? `${cfg.bg} ${cfg.text} ${cfg.border} ring-2 ring-offset-1 ring-primary-400`
                        : 'border-gray-200 text-gray-500 hover:bg-gray-50',
                    ].join(' ')}
                  >
                    {cfg.icon}
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-1.5">Review note (optional)</label>
            <textarea
              rows={3}
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Add a note visible to the applicant…"
              className={`${inputCls} resize-none`}
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-gray-200 rounded-xl text-[13px] font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[13px] font-bold rounded-xl shadow-sm shadow-primary-200/60 transition-colors"
            >
              {saving ? 'Saving…' : 'Save review'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

type Tab = 'fields' | 'applications';

export default function OrgApplicationsAdminPage() {
  const toast = useToast();

  const [tab, setTab] = useState<Tab>('applications');

  // Fields state
  const [fields, setFields]             = useState<OrgApplyField[]>([]);
  const [loadingFields, setLoadingFields] = useState(true);
  const [editingField, setEditingField]   = useState<OrgApplyField | null | 'new'>('new');
  const showFieldModal = editingField !== null;

  // Applications state
  const [applications, setApplications]   = useState<OrgApplySubmission[]>([]);
  const [loadingApps, setLoadingApps]     = useState(true);
  const [statusFilter, setStatusFilter]   = useState('');
  const [reviewingSub, setReviewingSub]   = useState<OrgApplySubmission | null>(null);

  // ── Load fields ──
  useEffect(() => {
    setLoadingFields(true);
    opportunitiesApi.adminOrgApplyFields()
      .then(setFields)
      .catch(() => {})
      .finally(() => setLoadingFields(false));
  }, []);

  // ── Load applications ──
  useEffect(() => {
    setLoadingApps(true);
    opportunitiesApi.adminOrgApplications(statusFilter || undefined)
      .then(setApplications)
      .catch(() => {})
      .finally(() => setLoadingApps(false));
  }, [statusFilter]);

  // ── Field CRUD ──
  const handleSaveField = async (data: Omit<OrgApplyField, 'id'>) => {
    if (editingField === 'new' || editingField === null) {
      const created = await opportunitiesApi.adminCreateOrgApplyField(data);
      setFields(prev => [...prev, created].sort((a, b) => a.order - b.order));
    } else {
      const updated = await opportunitiesApi.adminUpdateOrgApplyField((editingField as OrgApplyField).id, data);
      setFields(prev => prev.map(f => f.id === updated.id ? updated : f).sort((a, b) => a.order - b.order));
    }
    setEditingField(null);
    toast.success('Field saved');
  };

  const handleDeleteField = async (id: number) => {
    if (!confirm('Delete this field? Applications that used it will retain their answers.')) return;
    try {
      await opportunitiesApi.adminDeleteOrgApplyField(id);
      setFields(prev => prev.filter(f => f.id !== id));
      toast.success('Field deleted');
    } catch {
      toast.error('Failed to delete field');
    }
  };

  // ── Application review ──
  const handleReview = async (status: string, note: string) => {
    if (!reviewingSub) return;
    const updated = await opportunitiesApi.adminReviewOrgApplication(reviewingSub.id, {
      status,
      review_note: note,
    });
    setApplications(prev => prev.map(s => s.id === updated.id ? updated : s));
    setReviewingSub(null);
    toast.success('Application updated');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">

      {/* Page header */}
      <div className="mb-7">
        <h1 className="text-[22px] font-black text-gray-900">Organisation Applications</h1>
        <p className="text-[13.5px] text-gray-400 mt-1">
          Manage the application form and review incoming organisation requests.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-gray-100 rounded-xl p-1 w-fit">
        {(['applications', 'fields'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={[
              'px-4 py-2 rounded-lg text-[13px] font-semibold transition-all capitalize',
              tab === t
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700',
            ].join(' ')}
          >
            {t === 'applications' ? 'Applications' : 'Form Fields'}
          </button>
        ))}
      </div>

      {/* ── APPLICATIONS TAB ── */}
      {tab === 'applications' && (
        <div className="space-y-4">
          {/* Filter bar */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="pl-3.5 pr-8 py-2 text-[13px] bg-white border border-gray-200 rounded-xl appearance-none focus:outline-none focus:ring-2 focus:ring-primary-400 transition-all"
              >
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="reviewing">Reviewing</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
              <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
            <span className="text-[12px] text-gray-400 font-medium">
              {applications.length} application{applications.length !== 1 ? 's' : ''}
            </span>
          </div>

          {loadingApps ? (
            <div className="flex items-center justify-center py-16 text-gray-400">
              <svg className="animate-spin w-5 h-5 text-primary-400 mr-2" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
              </svg>
              <span className="text-[13px]">Loading…</span>
            </div>
          ) : applications.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
              <FileText size={32} className="mx-auto text-gray-300 mb-3" />
              <p className="text-[14px] text-gray-500">No applications found.</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm divide-y divide-gray-100">
              {applications.map(sub => {
                const name = sub.applicant_name || sub.applicant_email;
                return (
                  <div key={sub.id} className="flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-violet-400 flex items-center justify-center text-white text-[12px] font-bold shrink-0">
                        {(name[0] || '?').toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-gray-900 truncate">{name}</p>
                        <p className="text-[11.5px] text-gray-400 truncate">{sub.applicant_email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span className="text-[11px] text-gray-400 hidden sm:block">
                        {new Date(sub.submitted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                      <StatusBadge status={sub.status} />
                      {sub.status === 'approved' && sub.invite_token && (
                        sub.invite_used ? (
                          <span className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-lg">
                            <CheckCircle2 size={11} /> Account created
                          </span>
                        ) : (
                          <button
                            onClick={() => {
                              const url = `${window.location.origin}/org-invite/${sub.invite_token}`;
                              navigator.clipboard.writeText(url);
                              toast.success('Invite link copied!');
                            }}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11.5px] font-semibold border border-primary-200 text-primary-600 rounded-lg hover:bg-primary-50 transition-colors"
                            title="Copy invite link"
                          >
                            <Link2 size={12} /> Copy invite link
                          </button>
                        )
                      )}
                      <button
                        onClick={() => setReviewingSub(sub)}
                        className="px-3 py-1.5 text-[12px] font-semibold border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors"
                      >
                        Review
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── FIELDS TAB ── */}
      {tab === 'fields' && (
        <div className="space-y-4">
          {/* Header row */}
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-gray-500">
              {fields.length} field{fields.length !== 1 ? 's' : ''} in the application form
            </p>
            <button
              onClick={() => setEditingField('new')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-bold rounded-xl shadow-sm shadow-primary-200/60 transition-colors"
            >
              <Plus size={14} />
              Add field
            </button>
          </div>

          {loadingFields ? (
            <div className="flex items-center justify-center py-16 text-gray-400">
              <svg className="animate-spin w-5 h-5 text-primary-400 mr-2" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
              </svg>
              <span className="text-[13px]">Loading…</span>
            </div>
          ) : fields.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
              <Plus size={32} className="mx-auto text-gray-300 mb-3" />
              <p className="text-[14px] text-gray-500 mb-4">No fields yet. Add your first form field.</p>
              <button
                onClick={() => setEditingField('new')}
                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-bold rounded-xl shadow-sm shadow-primary-200/60 transition-colors"
              >
                Add first field
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm divide-y divide-gray-100">
              {fields.map(field => (
                <div key={field.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50 transition-colors">
                  <GripVertical size={15} className="text-gray-300 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-semibold text-gray-900">{field.label}</p>
                      {field.required && (
                        <span className="text-[10px] font-bold text-red-500 uppercase tracking-wide">required</span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-gray-400">
                      {FIELD_TYPES.find(t => t.value === field.field_type)?.label ?? field.field_type}
                      {field.options.length > 0 && ` · ${field.options.length} options`}
                      {field.placeholder && ` · "${field.placeholder}"`}
                    </p>
                  </div>
                  <span className="text-[11px] text-gray-300 font-medium shrink-0">#{field.order}</span>
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => setEditingField(field)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                      title="Edit"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      onClick={() => handleDeleteField(field.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Modals ── */}
      {showFieldModal && (
        <FieldModal
          field={editingField === 'new' ? null : (editingField as OrgApplyField)}
          onSave={handleSaveField}
          onClose={() => setEditingField(null)}
        />
      )}

      {reviewingSub && (
        <ReviewModal
          sub={reviewingSub}
          onSave={handleReview}
          onClose={() => setReviewingSub(null)}
        />
      )}
    </div>
  );
}
