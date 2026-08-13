import { useState, useRef, useCallback } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';
import type { NodeType, NodePriority, CanvasLabel } from '../../../types/canvas';

interface Member { id: number; full_name: string; avatar?: string | null; }

interface Props {
  members: Member[];
  labels: CanvasLabel[];
  filterMembers: number[];
  filterTypes: NodeType[];
  filterPriorities: NodePriority[];
  filterLabels: number[];
  onToggleMember: (id: number) => void;
  onToggleType: (t: NodeType) => void;
  onTogglePriority: (p: NodePriority) => void;
  onToggleLabel: (id: number) => void;
  onClearAll: () => void;
}

// ─── avatar helpers ──────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  'bg-blue-500', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500',
  'bg-rose-500',  'bg-cyan-500',  'bg-indigo-500',  'bg-teal-500',
];
function avatarColor(id: number) { return AVATAR_COLORS[id % AVATAR_COLORS.length]; }
function initials(name: string)  { return name.split(' ').slice(0, 2).map(p => p[0].toUpperCase()).join(''); }

// ─── small reusable dropdown ──────────────────────────────────────────────────

interface DropdownItem { value: string; label: string; dot?: string; }

function FilterDropdown({
  label, items, selected, onToggle,
}: {
  label: string;
  items: DropdownItem[];
  selected: string[];
  onToggle: (v: string) => void;
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const active = selected.length > 0;

  const open = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 4, left: r.left });
  }, []);

  return (
    <div className="relative">
      {pos && <div className="fixed inset-0 z-40" onPointerDown={() => setPos(null)} />}
      <button
        ref={btnRef}
        onClick={() => pos ? setPos(null) : open()}
        className={[
          'flex items-center gap-1 h-7 px-2.5 text-[12px] font-medium rounded-lg border transition-colors',
          active
            ? 'border-blue-300 bg-blue-50 text-blue-700'
            : 'border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-700',
        ].join(' ')}
      >
        {label}
        {active && (
          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white text-[9px] font-bold">
            {selected.length}
          </span>
        )}
        <ChevronDown size={10} className={active ? 'text-blue-500' : 'text-gray-400'} />
      </button>

      {pos && (
        <div
          className="fixed z-50 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 min-w-[160px]"
          style={{ top: pos.top, left: pos.left }}
        >
          {items.map(item => {
            const on = selected.includes(item.value);
            return (
              <button
                key={item.value}
                onClick={() => onToggle(item.value)}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 text-[12.5px] text-gray-700 transition-colors"
              >
                <div className={[
                  'w-3.5 h-3.5 rounded border-2 flex items-center justify-center shrink-0 transition-colors',
                  on ? 'bg-blue-500 border-blue-500' : 'border-gray-300',
                ].join(' ')}>
                  {on && <Check size={9} className="text-white" strokeWidth={3} />}
                </div>
                {item.dot && (
                  <span className={`w-2 h-2 rounded-full shrink-0 ${item.dot}`} />
                )}
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── main component ──────────────────────────────────────────────────────────

const TYPE_ITEMS: DropdownItem[] = [
  { value: 'task',        label: 'Task',        dot: 'bg-indigo-400' },
  { value: 'milestone',   label: 'Milestone',   dot: 'bg-amber-400'  },
  { value: 'deliverable', label: 'Deliverable', dot: 'bg-blue-400'   },
  { value: 'experiment',  label: 'Experiment',  dot: 'bg-purple-400' },
  { value: 'meeting',     label: 'Meeting',     dot: 'bg-green-400'  },
  { value: 'note',        label: 'Note',        dot: 'bg-gray-400'   },
];

const PRIORITY_ITEMS: DropdownItem[] = [
  { value: 'critical', label: 'Critical', dot: 'bg-red-500'   },
  { value: 'high',     label: 'High',     dot: 'bg-amber-400' },
  { value: 'medium',   label: 'Medium',   dot: 'bg-blue-400'  },
  { value: 'low',      label: 'Low',      dot: 'bg-gray-400'  },
];

const MAX_VISIBLE_AVATARS = 5;

// ─── assignee dropdown ────────────────────────────────────────────────────────

function AssigneeDropdown({
  members, selected, onToggle,
}: {
  members: Member[];
  selected: number[];
  onToggle: (id: number) => void;
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const active = selected.length > 0;

  const open = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 4, left: r.left });
  }, []);

  return (
    <div className="relative">
      {pos && <div className="fixed inset-0 z-40" onPointerDown={() => setPos(null)} />}
      <button
        ref={btnRef}
        onClick={() => pos ? setPos(null) : open()}
        className={[
          'flex items-center gap-1 h-7 px-2.5 text-[12px] font-medium rounded-lg border transition-colors',
          active
            ? 'border-blue-300 bg-blue-50 text-blue-700'
            : 'border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-700',
        ].join(' ')}
      >
        Assignee
        {active && (
          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white text-[9px] font-bold">
            {selected.length}
          </span>
        )}
        <ChevronDown size={10} className={active ? 'text-blue-500' : 'text-gray-400'} />
      </button>

      {pos && (
        <div
          className="fixed z-50 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 min-w-[200px] max-h-72 overflow-y-auto"
          style={{ top: pos.top, left: pos.left }}
        >
          {members.map(m => {
            const on = selected.includes(m.id);
            return (
              <button
                key={m.id}
                onClick={() => onToggle(m.id)}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-gray-50 transition-colors"
              >
                <div className={[
                  'w-3.5 h-3.5 rounded border-2 flex items-center justify-center shrink-0 transition-colors',
                  on ? 'bg-blue-500 border-blue-500' : 'border-gray-300',
                ].join(' ')}>
                  {on && <Check size={9} className="text-white" strokeWidth={3} />}
                </div>
                <div className="w-5 h-5 rounded-[3px] overflow-hidden shrink-0">
                  {m.avatar
                    ? <img src={m.avatar} alt={m.full_name} className="w-full h-full object-cover" />
                    : <div className={`w-full h-full flex items-center justify-center text-[8px] font-bold text-white ${avatarColor(m.id)}`}>
                        {initials(m.full_name)}
                      </div>
                  }
                </div>
                <span className="text-[12.5px] text-gray-700 truncate">{m.full_name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CanvasFilterBar({
  members, labels,
  filterMembers, filterTypes, filterPriorities, filterLabels,
  onToggleMember, onToggleType, onTogglePriority, onToggleLabel,
  onClearAll,
}: Props) {
  const hasAny = filterMembers.length > 0 || filterTypes.length > 0 || filterPriorities.length > 0 || filterLabels.length > 0;

  const visibleMembers = members.slice(0, MAX_VISIBLE_AVATARS);
  const overflowCount  = Math.max(0, members.length - MAX_VISIBLE_AVATARS);

  const labelItems: DropdownItem[] = labels.map(l => ({ value: String(l.id), label: l.name }));

  return (
    <div className="flex items-center gap-2">
      {/* Assignee dropdown */}
      {members.length > 0 && (
        <AssigneeDropdown
          members={members}
          selected={filterMembers}
          onToggle={onToggleMember}
        />
      )}

      {/* Divider */}
      <div className="w-px h-5 bg-gray-200" />

      {/* Type */}
      <FilterDropdown
        label="Type"
        items={TYPE_ITEMS}
        selected={filterTypes}
        onToggle={v => onToggleType(v as NodeType)}
      />

      {/* Priority */}
      <FilterDropdown
        label="Priority"
        items={PRIORITY_ITEMS}
        selected={filterPriorities}
        onToggle={v => onTogglePriority(v as NodePriority)}
      />

      {/* Label */}
      {labelItems.length > 0 && (
        <FilterDropdown
          label="Label"
          items={labelItems}
          selected={filterLabels.map(String)}
          onToggle={v => onToggleLabel(Number(v))}
        />
      )}

      {/* Clear all */}
      {hasAny && (
        <button
          onClick={onClearAll}
          className="flex items-center gap-1 h-7 px-2 text-[11px] text-gray-400 hover:text-gray-700 transition-colors"
        >
          <X size={11} />
          Clear
        </button>
      )}

      {/* Member avatar bubbles — overlapping, rightmost */}
      {members.length > 0 && (
        <>
          <div className="w-px h-5 bg-gray-200" />
          <div className="flex items-center">
            {visibleMembers.map((m, i) => {
              const selected = filterMembers.includes(m.id);
              return (
                <button
                  key={m.id}
                  onClick={() => onToggleMember(m.id)}
                  title={m.full_name}
                  style={{ marginLeft: i === 0 ? 0 : -8, zIndex: i }}
                  className={[
                    'w-6 h-6 rounded-full overflow-hidden shrink-0 transition-all relative',
                    selected
                      ? 'ring-2 ring-blue-500 ring-offset-1'
                      : 'ring-2 ring-white opacity-80 hover:opacity-100 hover:ring-gray-300',
                  ].join(' ')}
                >
                  {m.avatar
                    ? <img src={m.avatar} alt={m.full_name} className="w-full h-full object-cover" />
                    : <div className={`w-full h-full flex items-center justify-center text-[9px] font-bold text-white ${avatarColor(m.id)}`}>
                        {initials(m.full_name)}
                      </div>
                  }
                </button>
              );
            })}
            {overflowCount > 0 && (
              <div
                style={{ marginLeft: -8, zIndex: visibleMembers.length }}
                className="w-6 h-6 rounded-full bg-gray-200 ring-2 ring-white flex items-center justify-center text-[9px] font-semibold text-gray-600 shrink-0 relative"
              >
                +{overflowCount}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
