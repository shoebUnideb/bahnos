import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Camera, CheckCircle, Loader2 } from 'lucide-react';
import { adminApi } from '../../api/admin';
import apiClient from '../../api/apiClient';
import Avatar from '../../components/ui/Avatar';

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[10.5px] font-bold uppercase tracking-widest text-gray-400 mb-3 pb-2 border-b border-gray-100">
      {children}
    </h3>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[12px] font-semibold text-gray-700 mb-1">{label}</label>
      {hint && <p className="text-[11px] text-gray-400 mb-1">{hint}</p>}
      {children}
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 text-[13px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent placeholder-gray-300 transition bg-white';

/* ── Mentor form ─────────────────────────────── */
function MentorForm({ profile, onSave }: { profile: Record<string, unknown>; onSave: (data: FormData) => Promise<void> }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pictureFile, setPictureFile] = useState<File | null>(null);
  const [picturePreview, setPicturePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');

  const [bio, setBio]                       = useState(String(profile.bio ?? ''));
  const [headline, setHeadline]             = useState(String(profile.headline ?? ''));
  const [nationality, setNationality]       = useState(String(profile.nationality ?? ''));
  const [city, setCity]                     = useState(String(profile.city ?? ''));
  const [phone, setPhone]                   = useState(String(profile.phone ?? ''));
  const [linkedin, setLinkedin]             = useState(String(profile.linkedin_url ?? ''));
  const [github, setGithub]                 = useState(String(profile.github_url ?? ''));
  const [website, setWebsite]               = useState(String(profile.website_url ?? ''));
  const [currentRole, setCurrentRole]       = useState(String(profile.current_role ?? ''));
  const [currentCompany, setCurrentCompany] = useState(String(profile.current_company ?? ''));
  const [yearsExp, setYearsExp]             = useState(String(profile.years_experience ?? ''));
  const [education, setEducation]           = useState(String(profile.education ?? ''));
  const [languages, setLanguages]           = useState(String(profile.languages ?? ''));
  const [expertise, setExpertise]           = useState(String(profile.expertise ?? ''));
  const [mentoringAreas, setMentoringAreas] = useState(String(profile.mentoring_areas ?? ''));
  const [countriesExp, setCountriesExp]     = useState(String(profile.countries_expertise ?? ''));
  const [mentoringStyle, setMentoringStyle] = useState(String(profile.mentoring_style ?? ''));
  const [whatIOffer, setWhatIOffer]         = useState(String(profile.what_i_offer ?? ''));
  const [domain, setDomain]                 = useState(String(profile.domain ?? ''));
  const [preferredLevel, setPreferredLevel] = useState(String(profile.preferred_student_level ?? ''));
  const [timezone, setTimezone]             = useState(String(profile.timezone ?? ''));
  const [ownDegree, setOwnDegree]           = useState(String(profile.own_degree ?? ''));
  const [ownField, setOwnField]             = useState(String(profile.own_field_of_study ?? ''));
  const [ownUniversity, setOwnUniversity]   = useState(String(profile.own_university ?? ''));
  const [ownYear, setOwnYear]               = useState(String(profile.own_graduation_year ?? ''));

  const user = profile.user as Record<string, unknown>;
  const displayName = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || String(user?.username ?? '');
  const avatarSrc = picturePreview ?? (profile.profile_picture as string | null) ?? undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setErr('');
    const fd = new FormData();
    if (pictureFile) fd.append('profile_picture', pictureFile);
    fd.append('bio', bio); fd.append('headline', headline);
    fd.append('nationality', nationality); fd.append('city', city);
    fd.append('phone', phone); fd.append('linkedin_url', linkedin);
    fd.append('github_url', github); fd.append('website_url', website);
    fd.append('current_role', currentRole); fd.append('current_company', currentCompany);
    fd.append('years_experience', yearsExp); fd.append('education', education);
    fd.append('languages', languages); fd.append('expertise', expertise);
    fd.append('mentoring_areas', mentoringAreas); fd.append('countries_expertise', countriesExp);
    fd.append('mentoring_style', mentoringStyle); fd.append('what_i_offer', whatIOffer);
    fd.append('domain', domain); fd.append('preferred_student_level', preferredLevel);
    fd.append('timezone', timezone); fd.append('own_degree', ownDegree);
    fd.append('own_field_of_study', ownField); fd.append('own_university', ownUniversity);
    fd.append('own_graduation_year', ownYear);
    try {
      await onSave(fd);
      setPictureFile(null);
      setSaved(true); setTimeout(() => setSaved(false), 2500);
    } catch { setErr('Failed to save.'); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_420px] gap-4">
        {/* Left column */}
        <div className="space-y-4">
          {/* Avatar */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <Avatar name={displayName} src={avatarSrc} size="xl" />
                <button type="button" onClick={() => fileRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary-600 hover:bg-primary-700 text-white flex items-center justify-center shadow-md transition-colors">
                  <Camera size={13} />
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) { setPictureFile(f); setPicturePreview(URL.createObjectURL(f)); } }} />
              </div>
              <div>
                <p className="text-[16px] font-bold text-gray-900">{displayName}</p>
                <p className="text-[12px] text-gray-400 mt-0.5">@{String(user?.username ?? '')} · {String(user?.email ?? '')}</p>
              </div>
            </div>
          </div>
          {/* Personal */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Personal</SectionTitle>
            <div className="space-y-3">
              <Field label="Headline"><input type="text" value={headline} onChange={e => setHeadline(e.target.value)} placeholder="e.g. PhD at MIT | ML researcher | 5 yrs in Germany" className={inputCls} maxLength={160} /></Field>
              <Field label="Bio"><textarea rows={3} value={bio} onChange={e => setBio(e.target.value)} placeholder="A short introduction about yourself…" className={`${inputCls} resize-none`} /></Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Nationality"><input type="text" value={nationality} onChange={e => setNationality(e.target.value)} placeholder="e.g. Egyptian" className={inputCls} /></Field>
                <Field label="City / Location"><input type="text" value={city} onChange={e => setCity(e.target.value)} placeholder="e.g. Berlin, Germany" className={inputCls} /></Field>
              </div>
            </div>
          </div>
          {/* Contact */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Contact &amp; Links</SectionTitle>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Phone"><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+43 699 000 0000" className={inputCls} /></Field>
                <Field label="LinkedIn"><input type="url" value={linkedin} onChange={e => setLinkedin(e.target.value)} placeholder="https://linkedin.com/in/…" className={inputCls} /></Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="GitHub"><input type="url" value={github} onChange={e => setGithub(e.target.value)} placeholder="https://github.com/…" className={inputCls} /></Field>
                <Field label="Website"><input type="url" value={website} onChange={e => setWebsite(e.target.value)} placeholder="https://yoursite.com" className={inputCls} /></Field>
              </div>
            </div>
          </div>
        </div>
        {/* Right column */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Academic Background</SectionTitle>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Degree"><input type="text" value={ownDegree} onChange={e => setOwnDegree(e.target.value)} placeholder="e.g. MSc, PhD, BSc" className={inputCls} /></Field>
                <Field label="Field of Study"><input type="text" value={ownField} onChange={e => setOwnField(e.target.value)} placeholder="e.g. Computer Science" className={inputCls} /></Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="University"><input type="text" value={ownUniversity} onChange={e => setOwnUniversity(e.target.value)} placeholder="e.g. TU Berlin" className={inputCls} /></Field>
                <Field label="Graduation Year"><input type="text" maxLength={4} value={ownYear} onChange={e => setOwnYear(e.target.value)} placeholder="e.g. 2020" className={inputCls} /></Field>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Domain &amp; Matching</SectionTitle>
            <div className="space-y-3">
              <Field label="Field / Domain">
                <select value={domain} onChange={e => setDomain(e.target.value)} className={inputCls}>
                  <option value="">Select a domain…</option>
                  <option value="stem">STEM</option>
                  <option value="business">Business &amp; Economics</option>
                  <option value="humanities">Humanities</option>
                  <option value="medicine">Medicine &amp; Health Sciences</option>
                  <option value="law">Law</option>
                  <option value="arts">Arts &amp; Design</option>
                  <option value="social_sciences">Social Sciences</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Preferred Student Level">
                <select value={preferredLevel} onChange={e => setPreferredLevel(e.target.value)} className={inputCls}>
                  <option value="">Select a level…</option>
                  <option value="undergraduate">Undergraduate</option>
                  <option value="masters">Master's</option>
                  <option value="phd">PhD</option>
                  <option value="any">Any level</option>
                </select>
              </Field>
              <Field label="Timezone"><input type="text" value={timezone} onChange={e => setTimezone(e.target.value)} placeholder="e.g. Europe/Berlin, UTC+2" className={inputCls} /></Field>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Professional Background</SectionTitle>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Current Role"><input type="text" value={currentRole} onChange={e => setCurrentRole(e.target.value)} placeholder="e.g. Software Engineer" className={inputCls} /></Field>
                <Field label="Company"><input type="text" value={currentCompany} onChange={e => setCurrentCompany(e.target.value)} placeholder="e.g. Google" className={inputCls} /></Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Years of Experience"><input type="text" value={yearsExp} onChange={e => setYearsExp(e.target.value)} placeholder="e.g. 5" className={inputCls} /></Field>
                <Field label="Languages Spoken"><input type="text" value={languages} onChange={e => setLanguages(e.target.value)} placeholder="e.g. English, Arabic" className={inputCls} /></Field>
              </div>
              <Field label="Education"><input type="text" value={education} onChange={e => setEducation(e.target.value)} placeholder="e.g. MSc CS, TU Berlin" className={inputCls} /></Field>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Subject Areas &amp; Focus</SectionTitle>
            <div className="space-y-3">
              <Field label="Subject Areas"><input type="text" value={expertise} onChange={e => setExpertise(e.target.value)} placeholder="e.g. Machine Learning, Python (comma-separated)" className={inputCls} /></Field>
              <Field label="Mentoring Areas"><input type="text" value={mentoringAreas} onChange={e => setMentoringAreas(e.target.value)} placeholder="e.g. SOP writing, University selection" className={inputCls} /></Field>
              <Field label="Countries I Know Well"><input type="text" value={countriesExp} onChange={e => setCountriesExp(e.target.value)} placeholder="e.g. Germany, Austria" className={inputCls} /></Field>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Mentoring Approach</SectionTitle>
            <div className="space-y-3">
              <Field label="My Mentoring Style"><textarea rows={3} value={mentoringStyle} onChange={e => setMentoringStyle(e.target.value)} placeholder="How do you typically work with mentees?" className={`${inputCls} resize-none`} /></Field>
              <Field label="What I Offer"><textarea rows={3} value={whatIOffer} onChange={e => setWhatIOffer(e.target.value)} placeholder="What specific help can mentees expect?" className={`${inputCls} resize-none`} /></Field>
            </div>
          </div>
        </div>
      </div>
      {err && <p className="text-[12.5px] text-red-500 mt-3">{err}</p>}
      <div className="flex items-center gap-3 mt-4 justify-end">
        {saved && <span className="flex items-center gap-1.5 text-[12px] text-green-600 font-medium"><CheckCircle size={14} /> Saved</span>}
        <button type="submit" disabled={saving}
          className="flex items-center gap-2 px-5 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[13px] font-semibold rounded-lg shadow-sm transition-colors">
          {saving ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : <><Save size={14} /> Save changes</>}
        </button>
      </div>
    </form>
  );
}

/* ── Student form ────────────────────────────── */
function StudentForm({ profile, onSave }: { profile: Record<string, unknown>; onSave: (data: FormData) => Promise<void> }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pictureFile, setPictureFile] = useState<File | null>(null);
  const [picturePreview, setPicturePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    bio: String(profile.bio ?? ''), headline: String(profile.headline ?? ''),
    pronouns: String(profile.pronouns ?? ''), phone: String(profile.phone ?? ''),
    linkedin_url: String(profile.linkedin_url ?? ''), github_url: String(profile.github_url ?? ''),
    portfolio_url: String(profile.portfolio_url ?? ''), city: String(profile.city ?? ''),
    date_of_birth: String(profile.date_of_birth ?? ''),
    university: String(profile.university ?? ''), field_of_study: String(profile.field_of_study ?? ''),
    graduation_year: String(profile.graduation_year ?? ''), career_stage: String(profile.career_stage ?? ''),
    skills: String(profile.skills ?? ''), interests: String(profile.interests ?? ''),
    hobbies: String(profile.hobbies ?? ''), mentorship_goals: String(profile.mentorship_goals ?? ''),
    background_experience: String(profile.background_experience ?? ''),
    mentor_expectations: String(profile.mentor_expectations ?? ''),
  });

  const user = profile.user as Record<string, unknown>;
  const displayName = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || String(user?.username ?? '');
  const avatarSrc = picturePreview ?? (profile.profile_picture as string | null) ?? undefined;

  const set = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setErr('');
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (pictureFile) fd.append('profile_picture', pictureFile);
    try {
      await onSave(fd);
      setPictureFile(null);
      setSaved(true); setTimeout(() => setSaved(false), 2500);
    } catch { setErr('Failed to save.'); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_420px] gap-4">
        {/* Left column */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <Avatar name={displayName} src={avatarSrc} size="xl" />
                <button type="button" onClick={() => fileRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary-600 hover:bg-primary-700 text-white flex items-center justify-center shadow-md transition-colors">
                  <Camera size={13} />
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) { setPictureFile(f); setPicturePreview(URL.createObjectURL(f)); } }} />
              </div>
              <div>
                <p className="text-[16px] font-bold text-gray-900">{displayName}</p>
                <p className="text-[12px] text-gray-400 mt-0.5">@{String(user?.username ?? '')} · {String(user?.email ?? '')}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Personal Information</SectionTitle>
            <div className="space-y-3">
              <Field label="Headline"><input type="text" maxLength={120} value={form.headline} onChange={set('headline')} placeholder="e.g. CS student aiming for MSc in AI" className={inputCls} /></Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Pronouns"><input type="text" value={form.pronouns} onChange={set('pronouns')} placeholder="she/her" className={inputCls} /></Field>
                <Field label="City"><input type="text" value={form.city} onChange={set('city')} placeholder="Vienna" className={inputCls} /></Field>
              </div>
              <Field label="Bio"><textarea rows={3} value={form.bio} onChange={set('bio')} placeholder="A short introduction…" className={`${inputCls} resize-none`} /></Field>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Contact &amp; Links</SectionTitle>
            <div className="space-y-3">
              <Field label="Phone"><input type="tel" value={form.phone} onChange={set('phone')} placeholder="+43 699 000 0000" className={inputCls} /></Field>
              <Field label="LinkedIn"><input type="url" value={form.linkedin_url} onChange={set('linkedin_url')} placeholder="https://linkedin.com/in/yourname" className={inputCls} /></Field>
              <Field label="GitHub"><input type="url" value={form.github_url} onChange={set('github_url')} placeholder="https://github.com/yourname" className={inputCls} /></Field>
              <Field label="Portfolio / Website"><input type="url" value={form.portfolio_url} onChange={set('portfolio_url')} placeholder="https://yoursite.com" className={inputCls} /></Field>
            </div>
          </div>
        </div>
        {/* Right column */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Academic &amp; Professional</SectionTitle>
            <div className="space-y-3">
              <Field label="Career Stage">
                <select value={form.career_stage} onChange={set('career_stage')} className={inputCls}>
                  <option value="">Select…</option>
                  <option value="high_school">High school student</option>
                  <option value="undergraduate">Undergraduate student</option>
                  <option value="postgraduate">Postgraduate student</option>
                  <option value="early_career">Early career (0–3 years)</option>
                  <option value="mid_career">Mid career (3–10 years)</option>
                  <option value="career_changer">Career changer</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="University"><input type="text" value={form.university} onChange={set('university')} placeholder="e.g. TU Wien" className={inputCls} /></Field>
                <Field label="Field of Study"><input type="text" value={form.field_of_study} onChange={set('field_of_study')} placeholder="e.g. Computer Science" className={inputCls} /></Field>
              </div>
              <Field label="Graduation Year"><input type="text" maxLength={4} value={form.graduation_year} onChange={set('graduation_year')} placeholder="2026" className={inputCls} /></Field>
              <Field label="Skills" hint="Comma-separated"><input type="text" value={form.skills} onChange={set('skills')} placeholder="Python, React, data analysis" className={inputCls} /></Field>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Interests &amp; Hobbies</SectionTitle>
            <div className="space-y-3">
              <Field label="Interests"><textarea rows={2} value={form.interests} onChange={set('interests')} placeholder="e.g. sustainability, entrepreneurship" className={`${inputCls} resize-none`} /></Field>
              <Field label="Hobbies"><textarea rows={2} value={form.hobbies} onChange={set('hobbies')} placeholder="e.g. hiking, photography" className={`${inputCls} resize-none`} /></Field>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <SectionTitle>Mentee Introduction</SectionTitle>
            <div className="space-y-3">
              <Field label="Mentorship Goals"><textarea rows={4} maxLength={1000} value={form.mentorship_goals} onChange={set('mentorship_goals')} placeholder="What are you hoping to achieve through mentorship?" className={`${inputCls} resize-none`} /></Field>
              <Field label="Background &amp; Experience"><textarea rows={3} maxLength={500} value={form.background_experience} onChange={set('background_experience')} placeholder="Your background and experience level…" className={`${inputCls} resize-none`} /></Field>
              <Field label="What you look for in a mentor"><textarea rows={3} maxLength={500} value={form.mentor_expectations} onChange={set('mentor_expectations')} placeholder="What are you looking for in a mentor?" className={`${inputCls} resize-none`} /></Field>
            </div>
          </div>
        </div>
      </div>
      {err && <p className="text-[12.5px] text-red-500 mt-3">{err}</p>}
      <div className="flex items-center gap-3 mt-4 justify-end">
        {saved && <span className="flex items-center gap-1.5 text-[12px] text-green-600 font-medium"><CheckCircle size={14} /> Saved</span>}
        <button type="submit" disabled={saving}
          className="flex items-center gap-2 px-5 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[13px] font-semibold rounded-lg shadow-sm transition-colors">
          {saving ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : <><Save size={14} /> Save changes</>}
        </button>
      </div>
    </form>
  );
}

/* ── Page shell ──────────────────────────────── */
export default function AdminProfileEditPage() {
  const { userId } = useParams<{ userId: string }>();
  const navigate   = useNavigate();
  const uid        = Number(userId);

  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  useEffect(() => {
    adminApi.getProfile(uid)
      .then(d => setProfile(d as Record<string, unknown>))
      .catch(() => setError('Failed to load profile.'))
      .finally(() => setLoading(false));
  }, [uid]);

  const handleSave = async (data: FormData) => {
    await apiClient.initCsrf();
    await adminApi.editProfile(uid, data);
  };

  const user = profile?.user as Record<string, unknown> | undefined;
  const role = String(user?.role ?? '');
  const displayName = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || String(user?.username ?? '');

  return (
    <div className="pb-10">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/admin/users')}
            className="flex items-center gap-1.5 text-[12.5px] text-gray-500 hover:text-gray-800 transition-colors">
            <ArrowLeft size={14} /> Back to Users
          </button>
          <span className="text-gray-300">/</span>
          <h1 className="text-[18px] font-bold text-gray-900">
            {loading ? 'Edit Profile' : `Edit Profile — ${displayName}`}
          </h1>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-24 gap-3">
          <Loader2 size={20} className="animate-spin text-primary-500" />
          <p className="text-[13px] text-gray-400">Loading…</p>
        </div>
      )}

      {!loading && error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-[13px] text-red-700 font-medium">
          {error}
        </div>
      )}

      {!loading && profile && role === 'mentor' && (
        <MentorForm profile={profile} onSave={handleSave} />
      )}

      {!loading && profile && role === 'student' && (
        <StudentForm profile={profile} onSave={handleSave} />
      )}

      {!loading && profile && role === 'superadmin' && (
        <p className="text-[13px] text-gray-500 py-10 text-center">Superadmin accounts do not have a profile.</p>
      )}
    </div>
  );
}
