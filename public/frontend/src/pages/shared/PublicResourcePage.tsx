import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Clock, ExternalLink, FileText, Link as LinkIcon, BookOpen, Download, AlertCircle } from 'lucide-react';
import { getPublicResource, type PublicResource } from '../../api/workspaces';
import type { ApiError } from '../../api/apiClient';

const TYPE_META: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  file: { icon: <FileText size={18} />, label: 'File',  color: 'text-blue-600 bg-blue-50' },
  link: { icon: <LinkIcon  size={18} />, label: 'Link',  color: 'text-violet-600 bg-violet-50' },
  note: { icon: <BookOpen  size={18} />, label: 'Note',  color: 'text-emerald-600 bg-emerald-50' },
};

function Skeleton() {
  return (
    <div className="animate-pulse space-y-4 max-w-xl w-full">
      <div className="h-8 bg-gray-200 rounded w-3/4" />
      <div className="h-4 bg-gray-100 rounded w-1/2" />
      <div className="h-24 bg-gray-100 rounded" />
    </div>
  );
}

export default function PublicResourcePage() {
  const { token } = useParams<{ token: string }>();
  const [resource, setResource] = useState<PublicResource | null>(null);
  const [loading, setLoading]   = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [expired, setExpired]   = useState(false);

  useEffect(() => {
    if (!token) { setNotFound(true); setLoading(false); return; }
    getPublicResource(token)
      .then(setResource)
      .catch((err: ApiError) => {
        if (err?.status === 410) setExpired(true);
        else setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [token]);

  const meta = resource ? (TYPE_META[resource.resource_type] ?? TYPE_META.file) : null;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      {/* Minimal header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-3">
        <Link to="/login" className="flex items-center gap-2">
          <img src="/gile.png" alt="bahnos" className="h-6 w-auto" />
          <span className="text-[14px] font-bold text-gray-900 tracking-tight">bahnos</span>
        </Link>
      </header>

      {/* Content */}
      <main className="flex-1 flex items-start justify-center px-4 py-12">
        {loading ? (
          <Skeleton />
        ) : expired ? (
          <div className="flex flex-col items-center text-center py-16 max-w-sm">
            <div className="w-14 h-14 rounded-full bg-amber-50 flex items-center justify-center mb-4">
              <Clock size={24} className="text-amber-400" />
            </div>
            <p className="text-[15px] font-semibold text-gray-800">This link has expired</p>
            <p className="text-[13px] text-gray-400 mt-1.5">
              The owner set a time limit on this shared resource.
            </p>
            <Link to="/login" className="mt-6 text-[13px] text-primary-600 hover:underline">
              Sign in to bahnos →
            </Link>
          </div>
        ) : notFound ? (
          <div className="flex flex-col items-center text-center py-16 max-w-sm">
            <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mb-4">
              <AlertCircle size={24} className="text-red-400" />
            </div>
            <p className="text-[15px] font-semibold text-gray-800">This link is no longer available</p>
            <p className="text-[13px] text-gray-400 mt-1.5">
              The resource may have been removed or public sharing was turned off.
            </p>
            <Link to="/login" className="mt-6 text-[13px] text-primary-600 hover:underline">
              Sign in to bahnos →
            </Link>
          </div>
        ) : resource && meta ? (
          <div className="w-full max-w-xl">

            {/* Breadcrumb */}
            <p className="text-[12px] text-gray-400 mb-5">
              Shared from <span className="font-medium text-gray-600">{resource.workspace_name}</span> · bahnos
            </p>

            {/* Resource card */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">

              {/* Card header */}
              <div className="px-6 pt-6 pb-5 border-b border-gray-100">
                <div className="flex items-start gap-4">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${meta.color}`}>
                    {meta.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[18px] font-bold text-gray-900 leading-snug">{resource.title}</p>
                    <p className="text-[12px] text-gray-400 mt-0.5">{meta.label}</p>
                  </div>
                </div>
                {resource.description && (
                  <p className="mt-4 text-[13.5px] text-gray-600 leading-relaxed">{resource.description}</p>
                )}
              </div>

              {/* Card body */}
              <div className="px-6 py-5">
                {resource.resource_type === 'file' && resource.file_url && (
                  <a
                    href={resource.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-900 text-white text-[13px] font-medium rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    <Download size={14} /> Download file
                  </a>
                )}

                {resource.resource_type === 'link' && resource.url && (
                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-900 text-white text-[13px] font-medium rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    <ExternalLink size={14} /> Open link
                  </a>
                )}

                {resource.resource_type === 'note' && resource.body && (
                  <div className="prose prose-sm max-w-none text-gray-700 text-[13.5px] leading-relaxed whitespace-pre-wrap">
                    {resource.body}
                  </div>
                )}

                {resource.resource_type === 'note' && !resource.body && (
                  <p className="text-[13px] text-gray-400 italic">This note has no content.</p>
                )}
              </div>
            </div>

            {/* Footer */}
            <p className="text-[11.5px] text-gray-400 text-center mt-6">
              This resource was shared via{' '}
              <Link to="/login" className="text-primary-600 hover:underline">bahnos</Link>
            </p>

          </div>
        ) : null}
      </main>
    </div>
  );
}
