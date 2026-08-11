import { useEffect, useRef } from 'react';
import { AlertTriangle, Trash2, AlertCircle, CheckCircle } from 'lucide-react';

export type ConfirmVariant = 'danger' | 'warning' | 'default';

interface Props {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const VARIANT_CONFIG: Record<ConfirmVariant, {
  icon: React.ReactNode;
  iconBg: string;
  confirmBg: string;
}> = {
  danger: {
    icon: <Trash2 size={17} className="text-red-500" />,
    iconBg: 'bg-red-50',
    confirmBg: 'bg-red-600 hover:bg-red-700 text-white',
  },
  warning: {
    icon: <AlertTriangle size={17} className="text-amber-500" />,
    iconBg: 'bg-amber-50',
    confirmBg: 'bg-amber-500 hover:bg-amber-600 text-white',
  },
  default: {
    icon: <AlertCircle size={17} className="text-primary-500" />,
    iconBg: 'bg-primary-50',
    confirmBg: 'bg-primary-600 hover:bg-primary-700 text-white',
  },
};

export default function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel  = 'Cancel',
  variant      = 'default',
  busy         = false,
  onConfirm,
  onCancel,
}: Props) {
  const cfg        = VARIANT_CONFIG[variant];
  const confirmRef = useRef<HTMLButtonElement>(null);

  // Focus confirm button on mount; close on Escape
  useEffect(() => {
    confirmRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Dialog */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6 pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="pointer-events-auto w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-[#e0e0e0] p-6"
          onClick={e => e.stopPropagation()}
        >
          {/* Icon + heading */}
          <div className="flex items-start gap-3.5 mb-4">
            <div className={`w-9 h-9 rounded-xl ${cfg.iconBg} flex items-center justify-center shrink-0 mt-0.5`}>
              {cfg.icon}
            </div>
            <div className="flex-1 min-w-0">
              <p id="confirm-title" className="text-[14.5px] font-bold text-gray-900 leading-snug">
                {title}
              </p>
              {description && (
                <p className="text-[13px] text-gray-500 mt-1 leading-relaxed">
                  {description}
                </p>
              )}
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-2.5 mt-5">
            <button
              onClick={onCancel}
              disabled={busy}
              className="flex-1 py-2.5 rounded-xl border border-gray-200 text-[13px] font-semibold text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              ref={confirmRef}
              onClick={onConfirm}
              disabled={busy}
              className={`flex-1 py-2.5 rounded-xl text-[13px] font-semibold transition-colors disabled:opacity-50 ${cfg.confirmBg}`}
            >
              {busy ? 'Please wait…' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
