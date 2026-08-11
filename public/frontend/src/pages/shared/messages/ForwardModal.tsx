import { useRef, useEffect } from 'react';
import { X, Forward } from 'lucide-react';
import Avatar from '../../../components/ui/Avatar';
import type { Message, Conversation } from '../../../types';
import { stripHtml } from './messagesUtils';

interface ForwardModalProps {
  msg: Message;
  conversations: Conversation[];
  currentUserId: number;
  onForward: (targetUserId: number) => void;
  onClose: () => void;
}

export function ForwardModal({ msg, conversations, currentUserId, onForward, onClose }: ForwardModalProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const others = conversations.filter(c => c.user.id !== currentUserId);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center" onClick={e => { if (!ref.current?.contains(e.target as Node)) onClose(); }}>
      <div ref={ref} className="bg-white rounded-2xl shadow-2xl w-[380px] max-h-[70vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Forward size={16} className="text-gray-500" />
            <h3 className="text-[14px] font-semibold text-gray-800">Forward message</h3>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center hover:bg-gray-100 rounded-lg text-gray-400">
            <X size={15} />
          </button>
        </div>

        {/* Preview */}
        <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
          <p className="text-[11px] text-gray-400 mb-1">Message to forward</p>
          <p className="text-[12.5px] text-gray-700 line-clamp-2">{stripHtml(msg.body) || '📎 Attachment'}</p>
        </div>

        <div className="flex-1 overflow-y-auto py-2">
          {others.length === 0 ? (
            <p className="text-[13px] text-gray-400 text-center py-6">No conversations to forward to.</p>
          ) : (
            others.map(c => (
              <button key={c.user.id} onClick={() => onForward(c.user.id)}
                className="w-full flex items-center gap-3 px-5 py-2.5 hover:bg-gray-50 transition-colors text-left">
                <Avatar src={c.user.profile_picture ?? undefined} name={`${c.user.first_name ?? ''} ${c.user.last_name ?? ''}`.trim() || c.user.username} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-gray-800 truncate">
                    {`${c.user.first_name ?? ''} ${c.user.last_name ?? ''}`.trim() || c.user.username}
                  </p>
                  <p className="text-[11px] text-gray-400 truncate capitalize">{c.user.role}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
