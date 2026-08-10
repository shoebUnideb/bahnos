import { useState, useEffect, useRef } from 'react';
import {
  Save, Camera, Lock, Unlock, Eye, CheckCircle, Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import apiClient from '../../api/apiClient';
import { profileViewsApi } from '../../api/profileViews';
import type { ProfileViewEntry } from '../../api/profileViews';
import { useToast } from '../../context/ToastContext';
import Avatar from '../../components/ui/Avatar';
import ThemePicker from '../../components/ui/ThemePicker';
import FontPicker from '../../components/ui/FontPicker';
import type { OrganisationProfile } from '../../types';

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
      {hint && <p className="text-[11px] text-gray-400 mb-1.5">{hint}</p>}
      {children}
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 text-[13px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent placeholder-gray-300 transition bg-white';

export default function OrganisationProfilePage() {
  const { user, updateSettings, refreshUser } = useAuth();
  const { data: profile, loading: profileLoading, error: profileError, refetch } = useApi<OrganisationProfile>(
    () => apiClient.get<OrganisationProfile>('/api/organisation/profile/'),
  );
  const { data: viewers } = useApi(profileViewsApi.getMyViews);
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [pictureFile, setPictureFile]       = useState<File | null>(null);
  const [picturePreview, setPicturePreview] = useState<string | null>(null);
  const [orgName, setOrgName]               = useState('');
  const [orgType, setOrgType]               = useState('');
  const [foundedYear, setFoundedYear]       = useState('');
  const [mission, setMission]               = useState('');
  const [teamSize, setTeamSize]             = useState('');
  const [bio, setBio]                       = useState('');
  const [headline, setHeadline]             = useState('');
  const [city, setCity]                     = useState('');
  const [phone, setPhone]                   = useState('');
  const [linkedin, setLinkedin]             = useState('');
  const [github, setGithub]                 = useState('');
  const [website, setWebsite]               = useState('');
  const [currentRole, setCurrentRole]       = useState('');
  const [currentCompany, setCurrentCompany] = useState('');
  const [yearsExp, setYearsExp]             = useState('');
  const [education, setEducation]           = useState('');
  const [languages, setLanguages]           = useState('');
  const [expertise, setExpertise]           = useState('');
  const [countriesExp, setCountriesExp]     = useState('');
  const [timezone, setTimezone]             = useState('');
  const [saved, setSaved]                   = useState(false);
  const [saving, setSaving]                 = useState(false);
  const [savingPrivacy, setSavingPrivacy]   = useState(false);

  useEffect(() => {
    if (!profile) return;
    setOrgName(profile.org_name ?? '');
    setOrgType(profile.org_type ?? '');
    setFoundedYear(profile.founded_year ?? '');
    setMission(profile.mission ?? '');
    setTeamSize(profile.team_size ?? '');
    setBio(profile.bio ?? '');
    setHeadline(profile.headline ?? '');
    setCity(profile.city ?? '');
    setPhone(profile.phone ?? '');
    setLinkedin(profile.linkedin_url ?? '');
    setGithub(profile.github_url ?? '');
    setWebsite(profile.website_url ?? '');
    setCurrentRole(profile.current_role ?? '');
    setCurrentCompany(profile.current_company ?? '');
    setYearsExp(profile.years_experience ?? '');
    setEducation(profile.education ?? '');
    setLanguages(profile.languages ?? '');
    setExpertise(profile.expertise ?? '');
    setCountriesExp(profile.countries_expertise ?? '');
    setTimezone(profile.timezone ?? '');
  }, [profile]);

  const handlePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPictureFile(file);
    setPicturePreview(URL.createObjectURL(file));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const form = new FormData();
    if (pictureFile) form.append('profile_picture', pictureFile);
    form.append('org_name', orgName);
    form.append('org_type', orgType);
    form.append('founded_year', foundedYear);
    form.append('mission', mission);
    form.append('team_size', teamSize);
    form.append('bio', bio);
    form.append('headline', headline);
    form.append('city', city);
    form.append('phone', phone);
    form.append('linkedin_url', linkedin);
    form.append('github_url', github);
    form.append('website_url', website);
    form.append('current_role', currentRole);
    form.append('current_company', currentCompany);
    form.append('years_experience', yearsExp);
    form.append('education', education);
    form.append('languages', languages);
    form.append('expertise', expertise);
    form.append('countries_expertise', countriesExp);
    form.append('timezone', timezone);
    try {
      await apiClient.patch<OrganisationProfile>('/api/organisation/profile/', form);
      await refreshUser();
      setPictureFile(null);
      refetch();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const displayName =
    `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || (user?.username ?? '');
  const avatarSrc = picturePreview ?? profile?.profile_picture;

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center py-24 gap-3">
        <Loader2 size={20} className="animate-spin text-primary-500" />
        <p className="text-[13px] text-gray-400">Loading profile…</p>
      </div>
    );
  }

  if (profileError || !profile) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-[13px] text-red-700 font-medium">
        {profileError || 'Failed to load profile. Please refresh the page.'}
      </div>
    );
  }

  return (
    <div className="flex flex-col pb-8">

      {/* Page header */}
      <form onSubmit={handleSave}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-[22px] font-bold text-gray-900 leading-tight">My Profile</h1>
            <p className="text-[13px] text-gray-500 mt-0.5">
              Your organisation profile is visible to connected users.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {saved && (
              <span className="flex items-center gap-1.5 text-[12px] text-green-600 font-medium">
                <CheckCircle size={14} /> Saved
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[13px] font-semibold rounded-lg shadow-sm transition-colors"
            >
              {saving ? (
                <><Loader2 size={14} className="animate-spin" /> Saving…</>
              ) : (
                <><Save size={14} /> Save changes</>
              )}
            </button>
          </div>
        </div>

        {/* Two-column form grid */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_420px] gap-4">

          {/* ── Left column ── */}
          <div className="space-y-4">

            {/* Identity card */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <Avatar name={displayName} src={avatarSrc} size="xl" />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary-600 hover:bg-primary-700 text-white flex items-center justify-center shadow-md transition-colors"
                  >
                    <Camera size={13} />
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePictureChange}
                  />
                </div>
                <div>
                  <p className="text-[16px] font-bold text-gray-900">{displayName}</p>
                  <p className="text-[12px] text-gray-400 mt-0.5">
                    @{user?.username} · {user?.email}
                  </p>
                </div>
              </div>
            </div>

            {/* Organisation Identity */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <SectionTitle>Organisation Identity</SectionTitle>
              <div className="space-y-3">
                <Field label="Organisation Name">
                  <input
                    type="text"
                    value={orgName}
                    onChange={e => setOrgName(e.target.value)}
                    placeholder="e.g. GreenFuture e.V."
                    className={inputCls}
                    maxLength={160}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Organisation Type">
                    <select
                      value={orgType}
                      onChange={e => setOrgType(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">Select…</option>
                      <option value="ngo">NGO / Non-profit</option>
                      <option value="startup">Startup</option>
                      <option value="corporate">Corporate</option>
                      <option value="government">Government / Public sector</option>
                      <option value="education">Education / University</option>
                      <option value="research">Research Institute</option>
                      <option value="foundation">Foundation</option>
                      <option value="other">Other</option>
                    </select>
                  </Field>
                  <Field label="Founded Year">
                    <input
                      type="text"
                      value={foundedYear}
                      onChange={e => setFoundedYear(e.target.value)}
                      placeholder="e.g. 2012"
                      className={inputCls}
                      maxLength={4}
                    />
                  </Field>
                </div>
                <Field label="Team Size">
                  <select
                    value={teamSize}
                    onChange={e => setTeamSize(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Select…</option>
                    <option value="1-5">1–5</option>
                    <option value="6-15">6–15</option>
                    <option value="16-50">16–50</option>
                    <option value="51-200">51–200</option>
                    <option value="200+">200+</option>
                  </select>
                </Field>
                <Field label="Mission" hint="What does your organisation stand for?">
                  <textarea
                    rows={3}
                    value={mission}
                    onChange={e => setMission(e.target.value)}
                    placeholder="e.g. We empower youth across Eastern Europe through climate education and action programmes."
                    className={`${inputCls} resize-none`}
                  />
                </Field>
              </div>
            </div>

            {/* Personal */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <SectionTitle>Personal</SectionTitle>
              <div className="space-y-3">
                <Field label="Headline">
                  <input
                    type="text"
                    value={headline}
                    onChange={e => setHeadline(e.target.value)}
                    placeholder="e.g. Leading climate-tech NGO based in Berlin"
                    className={inputCls}
                    maxLength={160}
                  />
                </Field>
                <Field label="Bio">
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={e => setBio(e.target.value)}
                    placeholder="A short introduction about your organisation…"
                    className={`${inputCls} resize-none`}
                  />
                </Field>
                <Field label="City / Location">
                  <input
                    type="text"
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    placeholder="e.g. Berlin, Germany"
                    className={inputCls}
                  />
                </Field>
              </div>
            </div>

            {/* Contact & Links */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <SectionTitle>Contact &amp; Links</SectionTitle>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Phone">
                    <input
                      type="tel"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      placeholder="+43 699 000 0000"
                      className={inputCls}
                    />
                  </Field>
                  <Field label="LinkedIn">
                    <input
                      type="url"
                      value={linkedin}
                      onChange={e => setLinkedin(e.target.value)}
                      placeholder="https://linkedin.com/company/…"
                      className={inputCls}
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="GitHub">
                    <input
                      type="url"
                      value={github}
                      onChange={e => setGithub(e.target.value)}
                      placeholder="https://github.com/…"
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Website">
                    <input
                      type="url"
                      value={website}
                      onChange={e => setWebsite(e.target.value)}
                      placeholder="https://yourorg.com"
                      className={inputCls}
                    />
                  </Field>
                </div>
              </div>
            </div>

            {/* Messaging Privacy */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <SectionTitle>Messaging Privacy</SectionTitle>
              <p className="text-[12px] text-gray-400 -mt-1 mb-3">Control who can send you messages.</p>
              <div className="space-y-2">
                {[
                  {
                    value: 'open',
                    icon: <Unlock size={14} />,
                    label: 'Anyone can message me',
                    desc: 'Other users can send you messages directly without needing approval.',
                  },
                  {
                    value: 'request_required',
                    icon: <Lock size={14} />,
                    label: 'Contact request required',
                    desc: 'Others must send a contact request first. You approve before they can message you.',
                  },
                ].map(opt => (
                  <label
                    key={opt.value}
                    className={[
                      'flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors',
                      user?.message_permission === opt.value
                        ? 'border-primary-400 bg-primary-50'
                        : 'border-gray-200 hover:border-gray-300',
                    ].join(' ')}
                  >
                    <input
                      type="radio"
                      name="message_permission"
                      value={opt.value}
                      checked={user?.message_permission === opt.value}
                      disabled={savingPrivacy}
                      onChange={async () => {
                        setSavingPrivacy(true);
                        try {
                          await updateSettings({ message_permission: opt.value });
                        } finally {
                          setSavingPrivacy(false);
                        }
                      }}
                      className="mt-0.5 accent-primary-600"
                    />
                    <span
                      className={`mt-0.5 ${user?.message_permission === opt.value ? 'text-primary-600' : 'text-gray-400'}`}
                    >
                      {opt.icon}
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-gray-800">{opt.label}</p>
                      <p className="text-[11.5px] text-gray-500 mt-0.5">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
              {savingPrivacy && <p className="text-[11px] text-gray-400 mt-2">Saving…</p>}
            </div>

            {/* Appearance */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <SectionTitle>Appearance</SectionTitle>
              <ThemePicker />
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest mt-5 mb-2">Font</p>
              <FontPicker />
            </div>

          </div>

          {/* ── Right column ── */}
          <div className="space-y-4">

            {/* Professional Background */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <SectionTitle>Professional Background</SectionTitle>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Current Role">
                    <input
                      type="text"
                      value={currentRole}
                      onChange={e => setCurrentRole(e.target.value)}
                      placeholder="e.g. Programme Director"
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Organisation / Company">
                    <input
                      type="text"
                      value={currentCompany}
                      onChange={e => setCurrentCompany(e.target.value)}
                      placeholder="e.g. GreenFuture e.V."
                      className={inputCls}
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Years of Experience">
                    <input
                      type="text"
                      value={yearsExp}
                      onChange={e => setYearsExp(e.target.value)}
                      placeholder="e.g. 5"
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Languages">
                    <input
                      type="text"
                      value={languages}
                      onChange={e => setLanguages(e.target.value)}
                      placeholder="e.g. English, Arabic, German"
                      className={inputCls}
                    />
                  </Field>
                </div>
                <Field label="Education">
                  <input
                    type="text"
                    value={education}
                    onChange={e => setEducation(e.target.value)}
                    placeholder="e.g. MSc Environmental Policy, TU Berlin"
                    className={inputCls}
                  />
                </Field>
              </div>
            </div>

            {/* Expertise & Focus */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <SectionTitle>Subject Areas &amp; Focus</SectionTitle>
              <div className="space-y-3">
                <Field label="Subject Areas / Expertise">
                  <input
                    type="text"
                    value={expertise}
                    onChange={e => setExpertise(e.target.value)}
                    placeholder="e.g. Climate Policy, Sustainability, NGO Management (comma-separated)"
                    className={inputCls}
                  />
                </Field>
                <Field label="Countries / Regions of Expertise">
                  <input
                    type="text"
                    value={countriesExp}
                    onChange={e => setCountriesExp(e.target.value)}
                    placeholder="e.g. Germany, Austria, Netherlands"
                    className={inputCls}
                  />
                </Field>
                <Field label="Timezone">
                  <input
                    type="text"
                    value={timezone}
                    onChange={e => setTimezone(e.target.value)}
                    placeholder="e.g. Europe/Berlin, UTC+2"
                    className={inputCls}
                  />
                </Field>
              </div>
            </div>

          </div>
        </div>
      </form>

      {/* ── Below form: profile viewers ── */}
      {viewers && (viewers as ProfileViewEntry[]).length > 0 && (
        <div className="mt-4 bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
            <Eye size={13} className="text-primary-500" />
            <p className="text-[10.5px] font-bold uppercase tracking-widest text-gray-400">
              Who Viewed You
            </p>
            <span className="text-[11px] text-gray-400">
              ({(viewers as ProfileViewEntry[]).length})
            </span>
          </div>
          <div className="space-y-2">
            {(viewers as ProfileViewEntry[]).slice(0, 8).map(v => (
              <div key={v.id} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-primary-100 text-primary-700 text-[11px] font-bold flex items-center justify-center uppercase shrink-0">
                  {(v.first_name || v.username)[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-medium text-gray-800 truncate">
                    {v.first_name && v.last_name
                      ? `${v.first_name} ${v.last_name}`
                      : v.username}
                  </p>
                  <p className="text-[11px] text-gray-400 capitalize">{v.role}</p>
                </div>
                <span className="text-[11px] text-gray-400 shrink-0">
                  {new Date(v.viewed_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
