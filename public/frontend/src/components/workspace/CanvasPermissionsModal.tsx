import { useState, useEffect } from 'react';
import { Lock, Globe, Users, X, Check } from 'lucide-react';
import { canvasApi } from '../../api/canvas';
import { workspacesApi } from '../../api/workspaces';
import type { CanvasVisibility } from '../../types/canvas';
import type { WorkspaceMembership } from '../../types';

type ItemType = 'project' | 'folder' | 'canvas';

interface Props {
  workspaceId: number;
  item: {
    type: ItemType;
    id: number;
    name: string;
    projectId?: number;
    folderId?: number;
    visibility: CanvasVisibility;
    write_access: CanvasVisibility;
    visibility_member_ids: number[];
    write_member_ids: number[];
  };
  onSaved: (updated: { visibility: CanvasVisibility; write_access: CanvasVisibility; visibility_member_ids: number[]; write_member_ids: number[] }) => void;
  onClose: () => void;
}

interface MemberOption {
  id: number;
  displayName: string;
  avatar: string | null;
}

const VISIBILITY_OPTIONS: { value: CanvasVisibility; label: string; description: string; icon: React.ReactNode }[] = [
  { value: 'everyone',   label: 'Everyone',        description: 'All workspace members can see this',  icon: <Globe size={14} /> },
  { value: 'specific',   label: 'Specific members', description: 'Only selected members can see this', icon: <Users size={14} /> },
  { value: 'owner_only', label: 'Owner only',       description: 'Only you can see this',               icon: <Lock size={14} /> },
];

const WRITE_OPTIONS: { value: CanvasVisibility; label: string; description: string; icon: React.ReactNode }[] = [
  { value: 'everyone',   label: 'Everyone',        description: 'All members can edit this',           icon: <Globe size={14} /> },
  { value: 'specific',   label: 'Specific members', description: 'Only selected members can edit this', icon: <Users size={14} /> },
  { value: 'owner_only', label: 'Owner only',       description: 'Only you can edit this',              icon: <Lock size={14} /> },
];

export default function CanvasPermissionsModal({ workspaceId, item, onSaved, onClose }: Props) {
  const [visibility, setVisibility]   = useState<CanvasVisibility>(item.visibility);
  const [writeAccess, setWriteAccess] = useState<CanvasVisibility>(item.write_access);
  const [visMembers,  setVisMembers]  = useState<number[]>(item.visibility_member_ids);
  const [writeMembers, setWriteMembers] = useState<number[]>(item.write_member_ids);

  const [members,  setMembers]  = useState<MemberOption[]>([]);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState('');

  useEffect(() => {
    workspacesApi.getMembers(workspaceId).then(data => {
      const opts: MemberOption[] = data.approved.map(m => ({
        id:          m.student.user.id,
        displayName: [m.student.user.first_name, m.student.user.last_name].filter(Boolean).join(' ') || m.student.user.username,
        avatar:      m.student.profile_picture ?? null,
      }));
      setMembers(opts);
    }).catch(() => {});
  }, [workspaceId]);

  const toggleMember = (id: number, list: number[], setList: (l: number[]) => void) => {
    setList(list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const payload = {
        visibility,
        write_access: writeAccess,
        visibility_members: visibility === 'specific' ? visMembers : [],
        write_members:      writeAccess === 'specific' ? writeMembers : [],
      };
      if (item.type === 'project') {
        await canvasApi.setProjectPermissions(workspaceId, item.id, payload);
      } else if (item.type === 'folder' && item.projectId) {
        await canvasApi.setFolderPermissions(workspaceId, item.projectId, item.id, payload);
      } else if (item.type === 'canvas') {
        await canvasApi.setCanvasPermissions(item.id, payload);
      }
      onSaved({ visibility, write_access: writeAccess, visibility_member_ids: payload.visibility_members, write_member_ids: payload.write_members });
      onClose();
    } catch {
      setError('Failed to save permissions.');
    } finally {
      setSaving(false);
    }
  };

  const renderRadioGroup = (
    label: string,
    options: typeof VISIBILITY_OPTIONS,
    value: CanvasVisibility,
    onChange: (v: CanvasVisibility) => void,
    selectedIds: number[],
    setSelectedIds: (ids: number[]) => void,
  ) => (
    <div>
      <p className="text-[12px] font-semibold text-gray-500 uppercase tracking-wide mb-2">{label}</p>
      <div className="space-y-1 mb-3">
        {options.map(opt => (
          <label
            key={opt.value}
            className={[
              'flex items-start gap-3 px-3 py-2.5 rounded-lg cursor-pointer border transition-colors',
              value === opt.value
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-200 hover:bg-gray-50',
            ].join(' ')}
          >
            <input
              type="radio"
              className="sr-only"
              checked={value === opt.value}
              onChange={() => onChange(opt.value)}
            />
            <span className={`mt-0.5 ${value === opt.value ? 'text-primary-600' : 'text-gray-400'}`}>
              {opt.icon}
            </span>
            <div className="flex-1">
              <p className="text-[13px] font-medium text-gray-800">{opt.label}</p>
              <p className="text-[11.5px] text-gray-500">{opt.description}</p>
            </div>
            {value === opt.value && <Check size={14} className="mt-0.5 text-primary-600 shrink-0" />}
          </label>
        ))}
      </div>

      {value === 'specific' && members.length > 0 && (
        <div className="ml-1 mb-1">
          <p className="text-[11.5px] text-gray-500 mb-1.5">Select members:</p>
          <div className="max-h-36 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
            {members.map(m => {
              const checked = selectedIds.includes(m.id);
              return (
                <label key={m.id} className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-gray-50">
                  <input
                    type="checkbox"
                    className="accent-primary-600 w-3.5 h-3.5 shrink-0"
                    checked={checked}
                    onChange={() => toggleMember(m.id, selectedIds, setSelectedIds)}
                  />
                  {m.avatar ? (
                    <img src={m.avatar} className="w-5 h-5 rounded-full object-cover shrink-0" alt="" />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
                      <span className="text-[9px] font-semibold text-gray-500">{m.displayName[0]?.toUpperCase()}</span>
                    </div>
                  )}
                  <span className="text-[12.5px] text-gray-700 truncate">{m.displayName}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const itemLabel = item.type === 'project' ? 'Project' : item.type === 'folder' ? 'Folder' : 'Canvas';

  return (
    <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center px-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-gray-100 shrink-0">
          <div>
            <h2 className="text-[15px] font-semibold text-gray-900">Permissions</h2>
            <p className="text-[12px] text-gray-500 mt-0.5">{itemLabel}: <span className="font-medium text-gray-700">{item.name}</span></p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {renderRadioGroup('Who can see this', VISIBILITY_OPTIONS, visibility, setVisibility, visMembers, setVisMembers)}
          {renderRadioGroup('Who can edit this', WRITE_OPTIONS, writeAccess, setWriteAccess, writeMembers, setWriteMembers)}
        </div>

        {/* Footer */}
        <div className="px-5 pb-5 pt-3 border-t border-gray-100 shrink-0">
          {error && <p className="text-[12px] text-red-600 mb-2">{error}</p>}
          <div className="flex gap-2 justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-[12.5px] font-semibold bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-lg transition-colors"
            >
              {saving ? 'Saving…' : 'Save permissions'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
