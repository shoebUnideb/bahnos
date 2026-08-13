import { LogIn } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ErrorPageBase } from './ErrorPageBase';

export default function UnauthorizedPage() {
  const navigate = useNavigate();
  return (
    <ErrorPageBase
      code="401"
      icon={<LogIn size={24} className="text-primary-500" />}
      iconBg="bg-primary-50"
      title="Sign in required"
      subtitle="You need to be signed in to access this page. Please log in to continue."
      actions={[
        { label: 'Sign in', onClick: () => navigate('/login'), variant: 'primary' },
      ]}
      hideBack
    />
  );
}
