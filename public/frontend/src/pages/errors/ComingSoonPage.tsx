import { Rocket } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ErrorPageBase } from './ErrorPageBase';

interface Props {
  featureName?: string;
}

export default function ComingSoonPage({ featureName }: Props) {
  const navigate = useNavigate();
  return (
    <ErrorPageBase
      icon={<Rocket size={24} className="text-primary-500" />}
      iconBg="bg-primary-50"
      title={featureName ? `${featureName} is coming soon` : 'Coming soon'}
      subtitle="This feature is under active development. We're working hard to bring it to you — stay tuned!"
      actions={[
        { label: 'Go back', onClick: () => navigate(-1), variant: 'primary' },
        { label: 'Go home', onClick: () => navigate('/'), variant: 'secondary' },
      ]}
    />
  );
}
