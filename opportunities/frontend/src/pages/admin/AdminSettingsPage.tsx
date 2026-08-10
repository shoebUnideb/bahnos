import { useState, useEffect } from 'react';
import ThemePicker from '../../components/ui/ThemePicker';
import FontPicker from '../../components/ui/FontPicker';
import { adminApi } from '../../api/admin';
import type { PlatformSettings } from '../../api/admin';
import { useAuth } from '../../context/AuthContext';
import apiClient from '../../api/apiClient';

function SectionHead({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5">
      <h3 className="text-[13px] font-semibold text-gray-800">{title}</h3>
      <p className="text-[12px] text-gray-400 mt-0.5">{description}</p>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 ${
        checked ? 'bg-gray-800' : 'bg-gray-200'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-3 border-b border-gray-100 last:border-0">
      <div>
        <p className="text-[13px] text-gray-800">{label}</p>
        {description && <p className="text-[11.5px] text-gray-400 mt-0.5">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [settings, setSettings]   = useState<PlatformSettings | null>(null);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState<string | null>(null);
  const [savedKey, setSavedKey]   = useState<string | null>(null);
  const [maintenanceMsg, setMaintenanceMsg] = useState('');
  const [editingMsg, setEditingMsg]         = useState(false);
  const [savingMsg, setSavingMsg]           = useState(false);

  useEffect(() => {
    adminApi.getPlatformSettings()
      .then(data => { setSettings(data); setMaintenanceMsg(data.maintenance_message); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggle = async (key: keyof PlatformSettings, value: boolean) => {
    if (!settings) return;
    setSaving(key);
    const prev = settings;
    setSettings(s => s ? { ...s, [key]: value } : s);
    try {
      await apiClient.initCsrf();
      const updated = await adminApi.updatePlatformSettings({ [key]: value });
      setSettings(updated);
      setSavedKey(key);
      setTimeout(() => setSavedKey(null), 2000);
    } catch {
      setSettings(prev);
    } finally {
      setSaving(null);
    }
  };

  const saveMaintMsg = async () => {
    setSavingMsg(true);
    try {
      await apiClient.initCsrf();
      const updated = await adminApi.updatePlatformSettings({ maintenance_message: maintenanceMsg });
      setSettings(updated);
      setEditingMsg(false);
    } catch {
      /* noop */
    } finally {
      setSavingMsg(false);
    }
  };

  const displayName = user
    ? `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.username
    : '';

  return (
    <div className="max-w-full">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-[18px] font-bold text-gray-900">Settings</h1>
        <p className="text-[12.5px] text-gray-400 mt-0.5">Platform configuration.</p>
      </div>

      <div className="grid grid-cols-[1fr_360px] gap-5 items-start">

        {/* ── LEFT: Appearance ─────────────────────────── */}
        <div className="border border-gray-200 rounded-sm p-5">
          <SectionHead
            title="Appearance"
            description="Customize the platform theme and typography for all users."
          />
          <ThemePicker />
          <div className="mt-5">
            <p className="text-[12px] font-semibold text-gray-700 mb-2">Font</p>
            <FontPicker />
          </div>
        </div>

        {/* ── RIGHT column ─────────────────────────────── */}
        <div className="space-y-4">

          {/* Platform controls */}
          <div className="border border-gray-200 rounded-sm p-5">
            <SectionHead
              title="Platform controls"
              description="Control how users register and access the platform."
            />

            {loading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center justify-between py-3 border-b border-gray-100">
                    <div className="space-y-1">
                      <div className="h-3 w-36 bg-gray-100 rounded animate-pulse" />
                      <div className="h-2.5 w-48 bg-gray-100 rounded animate-pulse" />
                    </div>
                    <div className="h-5 w-9 bg-gray-100 rounded-full animate-pulse" />
                  </div>
                ))}
              </div>
            ) : settings ? (
              <>
                <SettingRow
                  label="Require organisation approval"
                  description="New organisations need admin approval before accessing the platform."
                >
                  <div className="flex items-center gap-2">
                    {savedKey === 'require_org_approval' && (
                      <span className="text-[11px] text-green-600">Saved</span>
                    )}
                    <Toggle
                      checked={settings.require_org_approval}
                      onChange={v => toggle('require_org_approval', v)}
                      disabled={saving === 'require_org_approval'}
                    />
                  </div>
                </SettingRow>

                <SettingRow
                  label="Allow user registration"
                  description="Users can create new accounts. Disable to close signups."
                >
                  <div className="flex items-center gap-2">
                    {savedKey === 'allow_user_registration' && (
                      <span className="text-[11px] text-green-600">Saved</span>
                    )}
                    <Toggle
                      checked={settings.allow_user_registration}
                      onChange={v => toggle('allow_user_registration', v)}
                      disabled={saving === 'allow_user_registration'}
                    />
                  </div>
                </SettingRow>

                <SettingRow
                  label="Maintenance mode"
                  description="Block non-admin access and show a maintenance notice."
                >
                  <div className="flex items-center gap-2">
                    {savedKey === 'maintenance_mode' && (
                      <span className="text-[11px] text-green-600">Saved</span>
                    )}
                    <Toggle
                      checked={settings.maintenance_mode}
                      onChange={v => toggle('maintenance_mode', v)}
                      disabled={saving === 'maintenance_mode'}
                    />
                  </div>
                </SettingRow>

                {settings.maintenance_mode && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <p className="text-[12px] text-gray-600 mb-1.5">Maintenance message</p>
                    {editingMsg ? (
                      <div className="space-y-2">
                        <textarea
                          value={maintenanceMsg}
                          onChange={e => setMaintenanceMsg(e.target.value)}
                          rows={3}
                          placeholder="We're performing scheduled maintenance. Back soon."
                          className="w-full px-3 py-2 text-[12.5px] border border-gray-200 rounded-sm focus:outline-none focus:ring-1 focus:ring-gray-400 resize-none"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={saveMaintMsg}
                            disabled={savingMsg}
                            className="px-3 py-1.5 text-[12px] bg-gray-800 text-white rounded-sm hover:bg-gray-700 disabled:opacity-50 transition-colors"
                          >
                            {savingMsg ? 'Saving…' : 'Save'}
                          </button>
                          <button
                            onClick={() => { setEditingMsg(false); setMaintenanceMsg(settings.maintenance_message); }}
                            className="px-3 py-1.5 text-[12px] text-gray-500 border border-gray-200 rounded-sm hover:bg-gray-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3">
                        <p className="flex-1 text-[12.5px] text-gray-500 italic">
                          {settings.maintenance_message || 'No message set — click Edit to add one.'}
                        </p>
                        <button
                          onClick={() => setEditingMsg(true)}
                          className="text-[12px] text-gray-500 hover:text-gray-700 underline underline-offset-2 shrink-0"
                        >
                          Edit
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-gray-400 mt-4">
                  Last updated: {new Date(settings.updated_at).toLocaleString()}
                </p>
              </>
            ) : (
              <p className="text-[12.5px] text-gray-400 py-4">Failed to load settings.</p>
            )}
          </div>

          {/* Account */}
          <div className="border border-gray-200 rounded-sm p-5">
            <SectionHead
              title="Account"
              description="Your admin account details."
            />
            <SettingRow label="Name">
              <span className="text-[12.5px] text-gray-500">{displayName || '—'}</span>
            </SettingRow>
            <SettingRow label="Username">
              <span className="text-[12.5px] text-gray-500">@{user?.username ?? '—'}</span>
            </SettingRow>
            <SettingRow label="Email">
              <span className="text-[12.5px] text-gray-500">{user?.email ?? '—'}</span>
            </SettingRow>
            <SettingRow label="Role">
              <span className="text-[12.5px] text-gray-500">Admin</span>
            </SettingRow>
          </div>

          {/* Coming soon */}
          <div className="border border-gray-200 rounded-sm p-5">
            <SectionHead
              title="More settings"
              description="Additional configuration planned for Phase 2."
            />
            <div className="opacity-40 pointer-events-none select-none">
              {[
                { label: 'Email notifications', description: 'Configure outbound email triggers.' },
                { label: 'Custom domain', description: 'Serve the platform on your own domain.' },
                { label: 'Data export', description: 'Export all platform data as JSON or CSV.' },
                { label: 'Two-factor auth', description: 'Require 2FA for all admin accounts.' },
              ].map(row => (
                <SettingRow key={row.label} label={row.label} description={row.description}>
                  <Toggle checked={false} onChange={() => {}} disabled />
                </SettingRow>
              ))}
            </div>
            <p className="text-[11.5px] text-gray-400 mt-4">Phase 2 — not yet available.</p>
          </div>

        </div>{/* end RIGHT column */}
      </div>
    </div>
  );
}
