import { useState, useEffect } from 'react';
import { Gauge } from 'lucide-react';
import { ErrorPageBase } from './ErrorPageBase';

interface Props {
  retryAfter?: number;
  onDismiss?: () => void;
}

export default function RateLimitedPage({ retryAfter = 60, onDismiss }: Props) {
  const [seconds, setSeconds] = useState(retryAfter);

  useEffect(() => {
    setSeconds(retryAfter);
  }, [retryAfter]);

  useEffect(() => {
    if (seconds <= 0) {
      onDismiss?.();
      return;
    }
    const id = setInterval(() => setSeconds(s => s - 1), 1000);
    return () => clearInterval(id);
  }, [seconds, onDismiss]);

  return (
    <ErrorPageBase
      code="429"
      icon={<Gauge size={24} className="text-orange-400" />}
      iconBg="bg-orange-50"
      title="Too many requests"
      subtitle={
        seconds > 0
          ? `You've made too many requests. Please wait ${seconds} second${seconds !== 1 ? 's' : ''} before trying again.`
          : 'You can try again now.'
      }
      actions={
        seconds === 0
          ? [
              {
                label: 'Try again',
                onClick: () => { onDismiss?.(); window.location.reload(); },
                variant: 'primary' as const,
              },
            ]
          : []
      }
      hideBack
    />
  );
}
