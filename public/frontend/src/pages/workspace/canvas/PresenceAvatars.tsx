import type { CanvasPresenceUser } from '../../../types/canvas';

const COLORS = ['bg-pink-500', 'bg-violet-500', 'bg-blue-500', 'bg-emerald-500', 'bg-amber-500'];

interface Props {
  users: CanvasPresenceUser[];
  currentUserId: number;
}

export function PresenceAvatars({ users, currentUserId }: Props) {
  const others = users.filter(u => u.user_id !== currentUserId);
  if (others.length === 0) return null;

  const visible = others.slice(0, 5);
  const overflow = others.length - visible.length;

  return (
    <div className="flex items-center gap-0.5">
      {visible.map((u, i) => (
        <div
          key={u.user_id}
          title={u.name}
          className={`w-6 h-6 rounded-full ${COLORS[i % COLORS.length]} flex items-center justify-center text-[10px] font-bold text-white ring-2 ring-white -ml-1 first:ml-0`}
        >
          {u.name.charAt(0).toUpperCase()}
        </div>
      ))}
      {overflow > 0 && (
        <div className="w-6 h-6 rounded-full bg-gray-300 flex items-center justify-center text-[9px] font-bold text-gray-600 ring-2 ring-white -ml-1">
          +{overflow}
        </div>
      )}
    </div>
  );
}
