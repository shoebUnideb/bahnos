import { Wrench } from 'lucide-react';
import { ErrorPageBase } from './ErrorPageBase';

export default function MaintenancePage() {
  return (
    <ErrorPageBase
      icon={<Wrench size={24} className="text-amber-500" />}
      iconBg="bg-amber-50"
      title="Under maintenance"
      subtitle="GILE is currently undergoing scheduled maintenance. We'll be back shortly. Thank you for your patience."
      actions={[
        { label: 'Refresh', onClick: () => window.location.reload(), variant: 'primary' },
      ]}
      hideBack
    />
  );
}
