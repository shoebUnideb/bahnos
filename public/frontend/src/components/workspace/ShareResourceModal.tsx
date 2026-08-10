import { useEffect, useState } from 'react';
import { Check, ChevronDown, Copy, Globe, Link2, Share2, Users, X } from 'lucide-react';
import type { WorkspaceResource, WorkspaceMembership } from '../../types';
import { workspacesApi } from '../../api/workspaces';
import { useAuth } from '../../context/AuthContext';

interface Props {
  resource: WorkspaceResource;
  workspaceId: number;
  workspaceSlug: string;
  onClose: () => void;
  onResourceUpdate: (updated: WorkspaceResource) => void;
}

const EXPIRY_OPTIONS: { label: string; ms: number | null }[] = [
  { label: 'Never', ms: null },
  { label: '6h',    ms: 6 * 3_600_000 },
  { label: '1d',    ms: 24 * 3_600_000 },
  { label: '3d',    ms: 3 * 24 * 3_600_000 },
  { label: '7d',    ms: 7 * 24 * 3_600_000 },
  { label: '30d',   ms: 30 * 24 * 3_600_000 },
];

function formatTimeLeft(iso: string): string {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const h = Math.floor(diff / 3_600_000);
  return h < 24 ? `${h}h left` : `${Math.floor(h / 24)}d left`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      onClick={copy}
      className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-md hover:bg-gray-50 transition-colors shrink-0"
    >
      {copied ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
      {copied ? 'Copied!' : 'Copy'}
    </button>
  );
}

export default function ShareResourceModal({ resource, workspaceId, workspaceSlug, onClose, onResourceUpdate }: Props) {
  const { user } = useAuth();
  const [members, setMembers]           = useState<WorkspaceMembership[]>([]);
  const [selected, setSelected]         = useState<Set<number>>(new Set());
  const [notifying, setNotifying]       = useState(false);
  const [notified, setNotified]         = useState<number | null>(null);
  const [toggling, setToggling]         = useState(false);
  const [toggleError, setToggleError]   = useState('');
  const [notifyError, setNotifyError]   = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [expiryMs, setExpiryMs] = useState<string>('null');

  const insideLink  = `${window.location.origin}/w/${workspaceSlug}/resources`;
  const outsideLink = `${window.location.origin}/shared/r/${resource.share_token}`;

  // Auto-disable if opened with an already-expired link
  useEffect(() => {
    if (!resource.is_public || !resource.share_expires_at) return;
    if (new Date(resource.share_expires_at).getTime() < Date.now()) {
      workspacesApi.updateResource(workspaceId, resource.id, {
        is_public: false, share_expires_at: null,
      }).then(onResourceUpdate).catch(() => {});
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    workspacesApi.getMembers(workspaceId)
      .then(data => setMembers(data.approved.filter(m => m.student.user.id !== user?.id)))
      .catch(() => {});
  }, [workspaceId, user?.id]);

  const toggleSelect = (userId: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(userId) ? next.delete(userId) : next.add(userId);
      return next;
    });
  };

  const handleNotify = async () => {
    if (selected.size === 0) return;
    setNotifying(true);
    setNotifyError('');
    try {
      const res = await workspacesApi.notifyResourceMembers(workspaceId, resource.id, [...selected]);
      setNotified(res.notified);
      setSelected(new Set());
      setTimeout(() => setNotified(null), 3000);
    } catch {
      setNotifyError('Failed to send notifications.');
    } finally {
      setNotifying(false);
    }
  };

  const handleTogglePublic = async () => {
    setToggling(true);
    setToggleError('');
    try {
      const updated = await workspacesApi.updateResource(workspaceId, resource.id, {
        is_public: !resource.is_public,
        share_expires_at: null,
      });
      setExpiryMs('null');
      onResourceUpdate(updated);
    } catch {
      setToggleError('Failed to update. Please try again.');
    } finally {
      setToggling(false);
    }
  };

  const handleSetExpiry = async (ms: number | null) => {
    setToggling(true);
    setToggleError('');
    try {
      const share_expires_at = ms ? new Date(Date.now() + ms).toISOString() : null;
      const updated = await workspacesApi.updateResource(workspaceId, resource.id, { share_expires_at });
      onResourceUpdate(updated);
    } catch {
      setToggleError('Failed to update expiry.');
    } finally {
      setToggling(false);
    }
  };

  const filteredMembers = members.filter(m => {
    const name = `${m.student.user.first_name} ${m.student.user.last_name} ${m.student.user.username}`.toLowerCase();
    return name.includes(memberSearch.toLowerCase());
  });

  return (
    <div
      onClick={e => { if (e.currentTarget === e.target) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-[480px] overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center">
              <Share2 size={15} className="text-primary-600" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-gray-900 truncate max-w-[300px]">{resource.title}</p>
              <p className="text-[11px] text-gray-400">Share this resource</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
            <X size={15} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-5 max-h-[70vh] overflow-y-auto">

          {/* ── Section 1: Inside workspace ─────────────── */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Link2 size={13} className="text-gray-400" />
              <p className="text-[12px] font-semibold text-gray-700 uppercase tracking-wide">Inside workspace</p>
            </div>
            <p className="text-[12px] text-gray-500 mb-3">
              Anyone who is a member of this workspace can open this link.
            </p>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 px-3 py-1.5 text-[12px] text-gray-500 bg-gray-50 border border-gray-200 rounded-md truncate">
                {insideLink}
              </div>
              <CopyButton text={insideLink} />
            </div>

            {/* Member notify */}
            <div className="mt-4">
              <div className="flex items-center gap-1.5 mb-2">
                <Users size={12} className="text-gray-400" />
                <p className="text-[11.5px] font-medium text-gray-600">Notify members</p>
              </div>
              {members.length === 0 ? (
                <p className="text-[12px] text-gray-400 py-2">No other members in this workspace.</p>
              ) : (
                <>
                  <input
                    type="text"
                    placeholder="Search members..."
                    value={memberSearch}
                    onChange={e => setMemberSearch(e.target.value)}
                    className="w-full px-3 py-1.5 text-[12px] border border-gray-200 rounded-md mb-2 focus:outline-none focus:ring-1 focus:ring-gray-300"
                  />
                  <div className="max-h-[140px] overflow-y-auto space-y-0.5 border border-gray-100 rounded-md">
                    {filteredMembers.map(m => {
                      const uid  = m.student.user.id;
                      const name = `${m.student.user.first_name} ${m.student.user.last_name}`.trim() || m.student.user.username;
                      return (
                        <label key={uid} className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selected.has(uid)}
                            onChange={() => toggleSelect(uid)}
                            className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          />
                          {m.student.user.profile_picture ? (
                            <img src={m.student.user.profile_picture} className="w-5 h-5 rounded-full object-cover" alt="" />
                          ) : (
                            <div className="w-5 h-5 rounded-full bg-primary-100 text-primary-700 text-[9px] font-bold flex items-center justify-center">
                              {name[0]?.toUpperCase()}
                            </div>
                          )}
                          <span className="text-[12.5px] text-gray-700">{name}</span>
                        </label>
                      );
                    })}
                    {filteredMembers.length === 0 && (
                      <p className="text-[12px] text-gray-400 px-3 py-2">No members match.</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    {notified !== null && (
                      <span className="text-[12px] text-green-600 flex items-center gap-1">
                        <Check size={12} /> Notified {notified} member{notified !== 1 ? 's' : ''}
                      </span>
                    )}
                    {notifyError && (
                      <span className="text-[12px] text-red-500">{notifyError}</span>
                    )}
                    <button
                      onClick={handleNotify}
                      disabled={selected.size === 0 || notifying}
                      className="ml-auto px-3 py-1.5 text-[12px] font-medium bg-gray-800 text-white rounded-md hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      {notifying ? 'Sending…' : `Notify${selected.size > 0 ? ` (${selected.size})` : ''}`}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <hr className="border-gray-100" />

          {/* ── Section 2: Outside workspace ────────────── */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Globe size={13} className="text-gray-400" />
              <p className="text-[12px] font-semibold text-gray-700 uppercase tracking-wide">Outside workspace</p>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12.5px] text-gray-700 font-medium">Public access</p>
                <p className="text-[11.5px] text-gray-400 mt-0.5">
                  {resource.is_public ? 'Anyone with the link can view this.' : 'Only workspace members can access.'}
                </p>
                {toggleError && <p className="text-[11.5px] text-red-500 mt-0.5">{toggleError}</p>}
              </div>
              <button
                onClick={handleTogglePublic}
                disabled={toggling}
                role="switch"
                aria-checked={resource.is_public}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none ${
                  resource.is_public ? 'bg-gray-800' : 'bg-gray-200'
                } ${toggling ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                  resource.is_public ? 'translate-x-[18px]' : 'translate-x-[3px]'
                }`} />
              </button>
            </div>

            {resource.is_public && (
              <div className="mt-3 space-y-2">
                {/* Expiry dropdown */}
                <div className="flex items-center gap-2.5">
                  <span className="text-[12px] text-gray-500 shrink-0">Link expires:</span>
                  <div className="relative">
                    <select
                      value={expiryMs}
                      disabled={toggling}
                      onChange={e => {
                        const val = e.target.value;
                        setExpiryMs(val);
                        const ms = val === 'null' ? null : parseInt(val, 10);
                        handleSetExpiry(ms);
                      }}
                      className="appearance-none pl-3 pr-7 py-1.5 text-[12px] font-medium text-gray-700 bg-white border border-gray-200 rounded-lg shadow-sm cursor-pointer hover:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {EXPIRY_OPTIONS.map(opt => (
                        <option key={opt.label} value={String(opt.ms)}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400" />
                  </div>
                  {resource.share_expires_at && (
                    <span className="text-[11.5px] text-amber-600 font-medium">
                      {formatTimeLeft(resource.share_expires_at)}
                    </span>
                  )}
                </div>

                {/* Public URL */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0 px-3 py-1.5 text-[12px] text-gray-500 bg-gray-50 border border-gray-200 rounded-md truncate">
                    {outsideLink}
                  </div>
                  <CopyButton text={outsideLink} />
                </div>
                <p className="text-[11.5px] text-amber-600 bg-amber-50 border border-amber-100 rounded-md px-3 py-2">
                  Anyone with this link can view this resource without logging in.
                </p>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
