import { Search } from 'lucide-react';
import { ErrorPageBase } from './ErrorPageBase';

export default function NotFoundPage() {
  return (
    <ErrorPageBase
      code="404"
      icon={<Search size={24} className="text-gray-500" />}
      title="Page not found"
      subtitle="The page you're looking for doesn't exist or has been moved."
    />
  );
}
