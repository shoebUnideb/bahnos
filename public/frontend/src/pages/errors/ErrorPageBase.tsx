import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, ArrowLeft } from 'lucide-react';

interface Action {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
  icon?: ReactNode;
}

interface Props {
  code?: string | number;
  icon: ReactNode;
  iconBg?: string;
  title: string;
  subtitle: string;
  actions?: Action[];
  hideBack?: boolean;
}

export function ErrorPageBase({ code, icon, iconBg = 'bg-gray-100', title, subtitle, actions, hideBack }: Props) {
  const navigate = useNavigate();

  const defaultActions: Action[] = [
    { label: 'Go home', onClick: () => navigate('/'), variant: 'primary', icon: <Home size={14} /> },
    ...(!hideBack ? [{ label: 'Go back', onClick: () => navigate(-1), variant: 'secondary' as const, icon: <ArrowLeft size={14} /> }] : []),
  ];

  const finalActions = actions ?? defaultActions;

  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-6 relative overflow-hidden">
      {code !== undefined && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <span className="text-[200px] font-black text-gray-50 leading-none tracking-tighter">
            {code}
          </span>
        </div>
      )}

      <div className="relative z-10 text-center max-w-sm">
        <div className={`w-14 h-14 ${iconBg} rounded-2xl flex items-center justify-center mx-auto mb-5`}>
          {icon}
        </div>

        <h1 className="text-[22px] font-bold text-gray-900 mb-2">{title}</h1>
        <p className="text-[13.5px] text-gray-500 leading-relaxed mb-7">{subtitle}</p>

        {finalActions.length > 0 && (
          <div className="flex items-center justify-center gap-3 flex-wrap">
            {finalActions.map((a, i) => (
              <button
                key={i}
                onClick={a.onClick}
                className={`flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold rounded-xl transition-colors ${
                  a.variant === 'primary'
                    ? 'bg-primary-600 hover:bg-primary-700 text-white'
                    : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {a.icon}
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
