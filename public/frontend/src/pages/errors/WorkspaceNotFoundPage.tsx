import { FolderX } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ErrorPageBase } from './ErrorPageBase';

export default function WorkspaceNotFoundPage() {
  const navigate = useNavigate();
  return (
    <ErrorPageBase
      icon={<FolderX size={24} className="text-gray-500" />}
      title="Workspace not found"
      subtitle="This workspace doesn't exist or has been removed. You may have been removed from it."
      actions={[
        { label: 'My workspaces', onClick: () => navigate('/workspaces'), variant: 'primary' },
        { label: 'Go home', onClick: () => navigate('/'), variant: 'secondary' },
      ]}
      hideBack
    />
  );
}
