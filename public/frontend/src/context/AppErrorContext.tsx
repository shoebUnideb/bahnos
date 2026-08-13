import { createContext, useContext, useState, useEffect, useRef, type ReactNode } from 'react';
import { setGlobalErrorHandler } from '../api/apiClient';
import MaintenancePage from '../pages/errors/MaintenancePage';
import RateLimitedPage from '../pages/errors/RateLimitedPage';
import AccountSuspendedPage from '../pages/errors/AccountSuspendedPage';
import { OfflinePage } from '../pages/errors/OfflinePage';
import { AlertTriangle, X } from 'lucide-react';

type AppErrorType = 'maintenance' | 'rate_limited' | 'suspended' | null;

interface AppErrorContextValue {
  setAppError: (type: AppErrorType, retryAfter?: number) => void;
  clearError: () => void;
}

const AppErrorContext = createContext<AppErrorContextValue>({
  setAppError: () => {},
  clearError: () => {},
});

export function AppErrorProvider({ children }: { children: ReactNode }) {
  const [error, setError] = useState<AppErrorType>(null);
  const [retryAfter, setRetryAfter] = useState(60);
  const [serverErrorToast, setServerErrorToast] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setAppError = (type: AppErrorType, ra?: number) => {
    setError(type);
    if (ra !== undefined) setRetryAfter(ra);
  };

  const clearError = () => setError(null);

  const showServerToast = () => {
    setServerErrorToast(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setServerErrorToast(false), 6000);
  };

  useEffect(() => {
    setGlobalErrorHandler((status: number, data: unknown, retryAfterSeconds?: number) => {
      if (status === 503) {
        setAppError('maintenance');
      } else if (status === 429) {
        setAppError('rate_limited', retryAfterSeconds ?? 60);
      } else if (status === 500) {
        showServerToast();
      } else if (status === 403) {
        const d = data as { detail?: string } | null;
        if (d?.detail && /suspend/i.test(d.detail)) {
          setAppError('suspended');
        }
      }
    });
  }, []);

  const overlay = (content: ReactNode) => (
    <div className="fixed inset-0 z-[200] bg-white">{content}</div>
  );

  return (
    <AppErrorContext.Provider value={{ setAppError, clearError }}>
      {children}
      <OfflinePage />
      {error === 'maintenance'  && overlay(<MaintenancePage />)}
      {error === 'rate_limited' && overlay(<RateLimitedPage retryAfter={retryAfter} onDismiss={clearError} />)}
      {error === 'suspended'    && overlay(<AccountSuspendedPage onDismiss={clearError} />)}

      {serverErrorToast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-[200] flex items-center gap-3 bg-white border border-red-200 px-4 py-3 rounded-xl shadow-lg max-w-sm">
          <AlertTriangle size={14} className="shrink-0 text-red-500" />
          <span className="flex-1 text-[12.5px] font-medium text-red-700">
            Server error — please try again in a moment.
          </span>
          <button
            onClick={() => setServerErrorToast(false)}
            className="shrink-0 p-0.5 text-red-400 hover:text-red-600 transition-colors ml-1"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </AppErrorContext.Provider>
  );
}

export const useAppError = () => useContext(AppErrorContext);
