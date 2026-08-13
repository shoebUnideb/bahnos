import { WifiOff } from 'lucide-react';
import { ErrorPageBase } from './ErrorPageBase';
import { useOnline } from '../../hooks/useOnline';

export function OfflinePage() {
  const online = useOnline();
  if (online) return null;
  return (
    <div className="fixed inset-0 z-[200] bg-white">
      <ErrorPageBase
        icon={<WifiOff size={24} className="text-gray-500" />}
        title="No internet connection"
        subtitle="Check your network and try again. Your work is saved and will sync once you're back online."
        actions={[
          { label: 'Try again', onClick: () => window.location.reload(), variant: 'primary' },
        ]}
        hideBack
      />
    </div>
  );
}
