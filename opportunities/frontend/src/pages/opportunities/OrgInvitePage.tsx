import { useState, useEffect, type FormEvent } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { opportunitiesApi } from '../../api/opportunities';
import { useAuth } from '../../context/AuthContext';

export default function OrgInvitePage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { register } = useAuth();

  const [invite, setInvite]       = useState<{ applicant_name: string; applicant_email: string } | null>(null);
  const [loadErr, setLoadErr]     = useState('');
  const [loading, setLoading]     = useState(true);
  const [done, setDone]           = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName]   = useState('');
  const [username, setUsername]   = useState('');
  const [password, setPassword]   = useState('');
  const [password2, setPassword2] = useState('');
  const [showPw, setShowPw]       = useState(false);
  const [errors, setErrors]       = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    opportunitiesApi.getOrgInvite(token)
      .then(data => {
        setInvite(data);
        const parts = data.applicant_name.trim().split(' ');
        setFirstName(parts[0] ?? '');
        setLastName(parts.slice(1).join(' ') ?? '');
      })
      .catch(err => setLoadErr((err as { message?: string })?.message ?? 'Invalid or expired invite link.'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});

    if (password !== password2) {
      setErrors({ password2: 'Passwords do not match.' });
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        first_name: firstName.trim(),
        last_name:  lastName.trim(),
        username:   username.trim(),
        email:      invite!.applicant_email,
        password,
        password2,
      });

      if (!result.ok) {
        const flat: Record<string, string> = {};
        for (const [k, v] of Object.entries(result.errors ?? {})) {
          flat[k] = Array.isArray(v) ? v[0] : v;
        }
        setErrors(flat);
        setSubmitting(false);
        return;
      }

      await opportunitiesApi.completeOrgInvite(token!, result.userId!);
      setDone(true);
    } catch (err: unknown) {
      setErrors({ general: (err as { message?: string })?.message ?? 'Something went wrong.' });
      setSubmitting(false);
    }
  };

  const inputCls = (field?: string) =>
    `w-full px-4 py-3 text-[14px] bg-gray-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 focus:bg-white focus:border-transparent placeholder-gray-300 transition-all disabled:opacity-60 ${
      field && errors[field] ? 'border-red-300 focus:ring-red-400' : 'border-gray-200'
    }`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-violet-50 to-primary-50 py-12 px-4">
      <div className="max-w-[480px] mx-auto">

        {/* Header row */}
        <div className="flex items-center justify-between mb-8">
          <Link to="/login" className="flex items-center gap-1.5 text-[13px] text-gray-500 hover:text-primary-600 transition-colors font-medium">
            <ArrowLeft size={14} />
            Back to sign in
          </Link>
          <img src="/gile.png" alt="bahnos" className="h-7 w-auto" />
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <svg className="animate-spin w-5 h-5 text-primary-500" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
            </svg>
          </div>
        )}

        {/* Error loading invite */}
        {!loading && loadErr && (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <Building2 size={22} className="text-red-500" />
            </div>
            <p className="text-[15px] font-bold text-gray-900 mb-2">Invalid invite link</p>
            <p className="text-[13.5px] text-gray-500 mb-6">{loadErr}</p>
            <Link to="/login" className="text-[13px] text-primary-600 hover:underline font-medium">← Back to sign in</Link>
          </div>
        )}

        {/* Success */}
        {done && (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={22} className="text-emerald-600" />
            </div>
            <p className="text-[17px] font-black text-gray-900 mb-2">Account created!</p>
            <p className="text-[13.5px] text-gray-500 mb-6">
              Your organisation account is ready. Sign in to set up your profile and start posting opportunities.
            </p>
            <button
              onClick={() => navigate('/login')}
              className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white text-[14px] font-bold rounded-xl shadow-md shadow-primary-200/60 transition-colors"
            >
              Sign in now
            </button>
          </div>
        )}

        {/* Form */}
        {!loading && !loadErr && !done && invite && (
          <>
            <div className="mb-7">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11.5px] font-bold mb-4 tracking-wide">
                <CheckCircle2 size={13} />
                Application Approved
              </div>
              <h1 className="text-[26px] font-black text-gray-900 leading-tight mb-2">
                Set up your account
              </h1>
              <p className="text-[13.5px] text-gray-500 leading-relaxed">
                Your organisation application was approved. Create your account to start posting opportunities.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-100 bg-emerald-50">
                <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-widest mb-0.5">Approved for</p>
                <p className="text-[14px] font-semibold text-gray-900">{invite.applicant_name}</p>
                <p className="text-[12.5px] text-gray-500">{invite.applicant_email}</p>
              </div>

              <div className="px-6 py-5 space-y-4">
                {errors.general && (
                  <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700">
                    {errors.general}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1.5 uppercase tracking-widest">
                      First name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text" required
                      value={firstName}
                      onChange={e => setFirstName(e.target.value)}
                      disabled={submitting}
                      className={inputCls('first_name')}
                      placeholder="First"
                    />
                    {errors.first_name && <p className="text-[11px] text-red-500 mt-1">{errors.first_name}</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1.5 uppercase tracking-widest">
                      Last name
                    </label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={e => setLastName(e.target.value)}
                      disabled={submitting}
                      className={inputCls('last_name')}
                      placeholder="Last"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1.5 uppercase tracking-widest">
                    Username <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text" required
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    disabled={submitting}
                    className={inputCls('username')}
                    placeholder="your_org_handle"
                  />
                  {errors.username && <p className="text-[11px] text-red-500 mt-1">{errors.username}</p>}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1.5 uppercase tracking-widest">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'} required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      disabled={submitting}
                      className={`${inputCls('password')} pr-11`}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw(p => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {errors.password && <p className="text-[11px] text-red-500 mt-1">{errors.password}</p>}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1.5 uppercase tracking-widest">
                    Confirm password <span className="text-red-500">*</span>
                  </label>
                  <input
                    type={showPw ? 'text' : 'password'} required
                    value={password2}
                    onChange={e => setPassword2(e.target.value)}
                    disabled={submitting}
                    className={inputCls('password2')}
                    placeholder="••••••••"
                  />
                  {errors.password2 && <p className="text-[11px] text-red-500 mt-1">{errors.password2}</p>}
                </div>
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
                      Creating account…
                    </>
                  ) : (
                    'Create account'
                  )}
                </button>
              </div>
            </form>

            <p className="text-center text-[11px] text-gray-300 mt-6">© 2026 bahnos · All rights reserved</p>
          </>
        )}
      </div>
    </div>
  );
}
