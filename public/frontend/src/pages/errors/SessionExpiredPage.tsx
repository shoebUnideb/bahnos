import { Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ErrorPageBase } from './ErrorPageBase';

export default function SessionExpiredPage() {
  const navigate = useNavigate();
  return (
    <ErrorPageBase
      icon={<Clock size={24} className="text-primary-500" />}
      iconBg="bg-primary-50"
      title="Session expired"
      subtitle="Your session has expired for security reasons. Please sign in again to continue where you left off."
      actions={[
        { label: 'Sign in again', onClick: () => navigate('/login'), variant: 'primary' },
      ]}
      hideBack
    />
  );
}
