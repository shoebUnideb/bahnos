import { MailX } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ErrorPageBase } from './ErrorPageBase';

export default function InvitationExpiredPage() {
  const navigate = useNavigate();
  return (
    <ErrorPageBase
      icon={<MailX size={24} className="text-red-400" />}
      iconBg="bg-red-50"
      title="Invitation expired"
      subtitle="This invite link is no longer valid — it may have already been used or has expired. Ask the workspace owner for a new link."
      actions={[
        { label: 'Sign in', onClick: () => navigate('/login'), variant: 'primary' },
        { label: 'Go home', onClick: () => navigate('/'), variant: 'secondary' },
      ]}
      hideBack
    />
  );
}
