import { ShieldOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ErrorPageBase } from './ErrorPageBase';

export default function ForbiddenPage() {
  const navigate = useNavigate();
  return (
    <ErrorPageBase
      code="403"
      icon={<ShieldOff size={24} className="text-red-400" />}
      iconBg="bg-red-50"
      title="Access denied"
      subtitle="You don't have permission to view this page. Contact your administrator if you think this is a mistake."
      actions={[
        { label: 'Go home', onClick: () => navigate('/'), variant: 'primary' },
        { label: 'Go back', onClick: () => navigate(-1), variant: 'secondary' },
      ]}
    />
  );
}
