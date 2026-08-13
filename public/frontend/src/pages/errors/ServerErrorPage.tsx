import { ServerCrash, RefreshCw } from 'lucide-react';
import { ErrorPageBase } from './ErrorPageBase';

interface Props {
  onDismiss?: () => void;
}

export default function ServerErrorPage({ onDismiss }: Props) {
  return (
    <ErrorPageBase
      code="500"
      icon={<ServerCrash size={24} className="text-orange-400" />}
      iconBg="bg-orange-50"
      title="Server error"
      subtitle="Something went wrong on our end. Our team has been notified. Please try again in a moment."
      actions={[
        { label: 'Try again', onClick: () => window.location.reload(), variant: 'primary', icon: <RefreshCw size={13} /> },
        ...(onDismiss ? [{ label: 'Dismiss', onClick: onDismiss, variant: 'secondary' as const }] : []),
      ]}
      hideBack
    />
  );
}
