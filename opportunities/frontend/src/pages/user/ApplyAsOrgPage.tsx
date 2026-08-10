import { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';
import { opportunitiesApi } from '../../api/opportunities';
import { useToast } from '../../context/ToastContext';
import { Building2, CheckCircle, Clock, XCircle, Loader2, Send } from 'lucide-react';
import type { OrgApplyField, OrgApplySubmission } from '../../api/opportunities';

const inputCls =
  'w-full px-3 py-2 text-[13px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent placeholder-gray-300 transition bg-white';

const STATUS_UI: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  pending:   { icon: <Clock size={16} />,        label: 'Pending review',   color: 'text-amber-600 bg-amber-50 border-amber-200' },
  reviewing: { icon: <Clock size={16} />,        label: 'Under review',     color: 'text-blue-600 bg-blue-50 border-blue-200' },
  approved:  { icon: <CheckCircle size={16} />,  label: 'Approved',         color: 'text-green-600 bg-green-50 border-green-200' },
  rejected:  { icon: <XCircle size={16} />,      label: 'Not approved',     color: 'text-red-600 bg-red-50 border-red-200' },
};

export default function ApplyAsOrgPage() {
  const toast = useToast();
  const { data: fields, loading: fieldsLoading } = useApi<OrgApplyField[]>(opportunitiesApi.orgApplyFields);
  const { data: existing, loading: existingLoading, refetch } = useApi<OrgApplySubmission | null>(
    opportunitiesApi.myOrgApplication,
  );

  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (fields) {
      setAnswers(Object.fromEntries(fields.map(f => [f.id, ''])));
    }
  }, [fields]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields) return;

    const required = fields.filter(f => f.required && !answers[f.id]?.trim());
    if (required.length) {
      toast.error(`Please fill in: ${required.map(f => f.label).join(', ')}`);
      return;
    }

    setSubmitting(true);
    try {
      await opportunitiesApi.orgApplySubmit({
        answers: fields.map(f => ({ field: f.id, value: answers[f.id] ?? '' })),
      });
      await refetch();
      toast.success('Application submitted! We\'ll review it shortly.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(msg || 'Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (existingLoading || fieldsLoading) {
    return (
      <div className="flex items-center justify-center py-24 gap-3">
        <Loader2 size={20} className="animate-spin text-primary-500" />
        <p className="text-[13px] text-gray-400">Loading…</p>
      </div>
    );
  }

  // Already submitted — show status
  if (existing) {
    const ui = STATUS_UI[existing.status] ?? STATUS_UI.pending;
    return (
      <div className="max-w-xl mx-auto pt-10">
        <div className="flex items-center gap-3 mb-6">
          <Building2 size={22} className="text-primary-600" />
          <h1 className="text-[20px] font-bold text-gray-900">Organisation Application</h1>
        </div>

        <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border mb-6 ${ui.color}`}>
          {ui.icon}
          <div>
            <p className="text-[13px] font-semibold">{ui.label}</p>
            <p className="text-[12px] opacity-80">
              Submitted {new Date(existing.submitted_at).toLocaleDateString()}
            </p>
          </div>
        </div>

        {existing.status === 'approved' && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-[13px] text-green-800">
            Your account has been upgraded to <strong>Organisation</strong>. Please log out and log back in to access all organisation features.
          </div>
        )}

        {existing.status === 'rejected' && existing.review_note && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <p className="text-[12px] font-semibold text-red-700 mb-1">Review note</p>
            <p className="text-[13px] text-red-800">{existing.review_note}</p>
          </div>
        )}

        {existing.answers.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 mt-4">
            <p className="text-[10.5px] font-bold uppercase tracking-widest text-gray-400 mb-3">Your answers</p>
            <div className="space-y-3">
              {existing.answers.map(a => (
                <div key={a.id}>
                  <p className="text-[12px] font-semibold text-gray-700">{a.field_label}</p>
                  <p className="text-[13px] text-gray-600 mt-0.5">{a.value || '—'}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // No fields configured yet
  if (!fields || fields.length === 0) {
    return (
      <div className="max-w-xl mx-auto pt-10">
        <div className="flex items-center gap-3 mb-6">
          <Building2 size={22} className="text-primary-600" />
          <h1 className="text-[20px] font-bold text-gray-900">Apply as Organisation</h1>
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 text-center">
          <p className="text-[13px] text-gray-500">The application form is not yet set up. Please check back later.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto pt-10">
      <div className="flex items-center gap-3 mb-2">
        <Building2 size={22} className="text-primary-600" />
        <h1 className="text-[20px] font-bold text-gray-900">Apply as Organisation</h1>
      </div>
      <p className="text-[13px] text-gray-500 mb-6">
        Fill in the form below. An admin will review your application and upgrade your account if approved.
      </p>

      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
        {fields.map(field => (
          <div key={field.id}>
            <label className="block text-[12px] font-semibold text-gray-700 mb-1">
              {field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}
            </label>
            {field.help_text && (
              <p className="text-[11px] text-gray-400 mb-1.5">{field.help_text}</p>
            )}
            {field.field_type === 'long_text' ? (
              <textarea
                rows={3}
                value={answers[field.id] ?? ''}
                onChange={e => setAnswers(p => ({ ...p, [field.id]: e.target.value }))}
                placeholder={field.placeholder || ''}
                className={`${inputCls} resize-none`}
              />
            ) : (
              <input
                type={field.field_type === 'email' ? 'email' : field.field_type === 'url' ? 'url' : 'text'}
                value={answers[field.id] ?? ''}
                onChange={e => setAnswers(p => ({ ...p, [field.id]: e.target.value }))}
                placeholder={field.placeholder || ''}
                className={inputCls}
              />
            )}
          </div>
        ))}

        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[13px] font-semibold rounded-lg shadow-sm transition-colors"
        >
          {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          {submitting ? 'Submitting…' : 'Submit application'}
        </button>
      </form>
    </div>
  );
}
