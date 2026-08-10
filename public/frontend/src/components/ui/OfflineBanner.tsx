import { WifiOff } from 'lucide-react';
import { useOnline } from '../../hooks/useOnline';

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div className="fixed top-10 inset-x-0 z-[150] flex justify-center pointer-events-none">
      <div className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-[12.5px] font-medium rounded-full shadow-lg mt-2 pointer-events-auto">
        <WifiOff size={13} className="shrink-0" />
        No internet connection — changes may not save
      </div>
    </div>
  );
}
