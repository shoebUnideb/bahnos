import { useState, useEffect, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2, ArrowLeft, CheckCircle2, Clock, XCircle, Eye, ChevronDown,
} from 'lucide-react';
import { opportunitiesApi, type OrgApplyField, type OrgApplySubmission } from '../../api/opportunities';

// ── Status badge ────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; icon: React.ReactNode; bg: string; text: string; border: string }> = {
  pending:   { label: 'Under Review',  icon: <Clock size={14} />,         bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200' },
  reviewing: { label: 'In Review',     icon: <Eye size={14} />,           bg: 'bg-blue-50',    text: 'text-blue-700',    border: 'border-blue-200' },
  approved:  { label: 'Approved',      icon: <CheckCircle2 size={14} />,  bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  rejected:  { label: 'Not Approved',  icon: <XCircle size={14} />,       bg: 'bg-red-50',     text: 'text-red-700',     border: 'border-red-200' },
};

// ── Dynamic field renderer ───────────────────────────────────────────────────

function DynamicField({
  field,
  value,
  onChange,
  disabled,
}: {
  field: OrgApplyField;
  value: unknown;
  onChange: (val: unknown) => void;
  disabled?: boolean;
}) {
  const base = 'w-full px-4 py-3 text-[14px] bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 focus:bg-white focus:border-transparent placeholder-gray-300 transition-all disabled:opacity-60 disabled:cursor-not-allowed';

  if (field.field_type === 'textarea') {
    return (
      <textarea
        rows={4}
        placeholder={field.placeholder || ''}
        value={(value as string) || ''}
        onChange={e => onChange(e.target.value)}
        disabled={disabled}
        required={field.required}
        className={`${base} resize-none`}
      />
    );
  }

  if (field.field_type === 'url') {
    return (
      <input
        type="url"
        placeholder={field.placeholder || 'https://'}
        value={(value as string) || ''}
        onChange={e => onChange(e.target.value)}
        disabled={disabled}
        required={field.required}
        className={base}
      />
    );
  }

  if (field.field_type === 'select') {
    return (
      <div className="relative">
        <select
          value={(value as string) || ''}
          onChange={e => onChange(e.target.value)}
          disabled={disabled}
          required={field.required}
          className={`${base} appearance-none pr-10`}
        >
          <option value="">Select an option…</option>
          {(field.options || []).map(opt => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
        <ChevronDown size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
      </div>
    );
  }

  return (
    <input
      type="text"
      placeholder={field.placeholder || ''}
      value={(value as string) || ''}
      onChange={e => onChange(e.target.value)}
      disabled={disabled}
      required={field.required}
      className={base}
    />
  );
}

// ── Status card ──────────────────────────────────────────────────────────────

function StatusCard({ sub }: { sub: OrgApplySubmission }) {
  const cfg = STATUS_CONFIG[sub.status] ?? STATUS_CONFIG.pending;
  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
      <div className={`flex items-center gap-3 px-6 py-4 border-b ${cfg.bg} ${cfg.border}`}>
        <span className={cfg.text}>{cfg.icon}</span>
        <div>
          <p className={`text-[13px] font-bold ${cfg.text}`}>{cfg.label}</p>
          <p className="text-[12px] text-gray-500 mt-0.5">
            Submitted {new Date(sub.submitted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>
      </div>

      {sub.review_note && (
        <div className="px-6 py-4 border-b border-gray-100">
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Review Note</p>
          <p className="text-[13.5px] text-gray-700 leading-relaxed">{sub.review_note}</p>
        </div>
      )}

      {sub.answers.length > 0 && (
        <div className="px-6 py-4 space-y-4">
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">Your Answers</p>
          {sub.answers.map((ans, i) => (
            <div key={i}>
              <p className="text-[12px] font-semibold text-gray-600 mb-1">{ans.field_label}</p>
              <p className="text-[13.5px] text-gray-800 leading-relaxed">
                {typeof ans.value === 'string' ? ans.value : JSON.stringify(ans.value)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export default function OrgApplyPage() {
  const [fields, setFields]       = useState<OrgApplyField[]>([]);
  const [loadingPage, setLoadingPage] = useState(true);

  const [name, setName]           = useState('');
  const [email, setEmail]         = useState('');
  const [answers, setAnswers]     = useState<Record<number, unknown>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]         = useState('');
  const [success, setSuccess]     = useState<OrgApplySubmission | null>(null);

  useEffect(() => {
    opportunitiesApi.orgApplyFields()
      .then(setFields)
      .catch(() => {})
      .finally(() => setLoadingPage(false));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = fields.map(f => ({ field: f.id, value: answers[f.id] ?? '' }));
      const result = await opportunitiesApi.orgApplySubmit({
        applicant_name: name.trim(),
        applicant_email: email.trim(),
        answers: payload,
      });
      setSuccess(result);
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message ?? 'Submission failed. Please try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = 'w-full px-4 py-3 text-[14px] bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 focus:bg-white focus:border-transparent placeholder-gray-300 transition-all disabled:opacity-60';

  if (loadingPage) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-violet-50 to-primary-50 flex items-center justify-center">
        <svg className="animate-spin w-5 h-5 text-primary-500" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
        </svg>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-violet-50 to-primary-50 py-12 px-4">
      <div className="max-w-[600px] mx-auto">

        {/* Back + branding */}
        <div className="flex items-center justify-between mb-8">
          <Link
            to="/login"
            className="flex items-center gap-1.5 text-[13px] text-gray-500 hover:text-primary-600 transition-colors font-medium"
          >
            <ArrowLeft size={14} />
            Back to sign in
          </Link>
          <img src="/gile.png" alt="bahnos" className="h-7 w-auto" />
        </div>

        {/* Header */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary-100 border border-primary-200 text-primary-700 text-[11.5px] font-bold mb-4 tracking-wide">
            <Building2 size={13} />
            Organisation Application
          </div>
          <h1 className="text-[28px] font-black text-gray-900 leading-tight mb-2">
            Apply as an Organisation
          </h1>
          <p className="text-[14px] text-gray-500 leading-relaxed">
            Post volunteer and career opportunities to our community.
            Complete the form below and our team will review your application.
          </p>
        </div>

        {/* Success state */}
        {success && (
          <div className="space-y-4">
            <StatusCard sub={success} />
            <div className="flex justify-center pt-2">
              <Link to="/login" className="text-[13px] text-primary-600 hover:underline font-medium">
                ← Return to sign in
              </Link>
            </div>
          </div>
        )}

        {/* Form */}
        {!success && (
          fields.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center shadow-sm">
              <Building2 size={32} className="mx-auto text-gray-300 mb-3" />
              <p className="text-[14px] text-gray-500">
                Applications are not currently open. Please check back later.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-100">
                <p className="text-[13.5px] font-bold text-gray-800">Application form</p>
                <p className="text-[12px] text-gray-400 mt-0.5">
                  Fields marked <span className="text-red-500">*</span> are required
                </p>
              </div>

              <div className="px-6 py-6 space-y-5">
                {error && (
                  <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700">
                    {error}
                  </div>
                )}

                {/* Contact info */}
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1.5 uppercase tracking-widest">
                    Your name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Full name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    disabled={submitting}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1.5 uppercase tracking-widest">
                    Email address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    disabled={submitting}
                    className={inputCls}
                  />
                </div>

                {fields.length > 0 && (
                  <div className="border-t border-gray-100 pt-5 space-y-5">
                    {fields.map(field => (
                      <div key={field.id}>
                        <label className="block text-[11px] font-bold text-gray-600 mb-1.5 uppercase tracking-widest">
                          {field.label}
                          {field.required && <span className="text-red-500 ml-0.5">*</span>}
                        </label>
                        {field.help_text && (
                          <p className="text-[11.5px] text-gray-400 mb-2">{field.help_text}</p>
                        )}
                        <DynamicField
                          field={field}
                          value={answers[field.id]}
                          onChange={val => setAnswers(prev => ({ ...prev, [field.id]: val }))}
                          disabled={submitting}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-6 pb-6">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-primary-600 hover:bg-primary-700 active:scale-[0.98] disabled:opacity-60 text-white text-[14px] font-bold rounded-xl shadow-md shadow-primary-200/60 transition-all flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
                      </svg>
                      Submitting…
                    </>
                  ) : (
                    'Submit Application'
                  )}
                </button>
              </div>
            </form>
          )
        )}

        <p className="text-center text-[11px] text-gray-300 mt-8">
          © 2026 bahnos · All rights reserved
        </p>
      </div>
    </div>
  );
}
