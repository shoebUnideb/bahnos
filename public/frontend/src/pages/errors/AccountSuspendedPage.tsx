import { Ban } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ErrorPageBase } from './ErrorPageBase';
import { tokens } from '../../api/apiClient';

interface Props {
  onDismiss?: () => void;
}

export default function AccountSuspendedPage({ onDismiss }: Props) {
  const navigate = useNavigate();

  const handleSignOut = () => {
    tokens.clear();
    onDismiss?.();
    navigate('/login');
  };

  return (
    <ErrorPageBase
      icon={<Ban size={24} className="text-red-500" />}
      iconBg="bg-red-50"
      title="Account suspended"
      subtitle="Your account has been suspended. If you believe this is a mistake, please contact our support team."
      actions={[
        { label: 'Contact support', onClick: () => window.open('mailto:support@gile.org'), variant: 'primary' },
        { label: 'Sign out', onClick: handleSignOut, variant: 'secondary' },
      ]}
      hideBack
    />
  );
}
