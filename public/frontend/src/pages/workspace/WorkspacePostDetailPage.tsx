import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Users, Lock } from 'lucide-react';
import { feedApi } from '../../api/feed';
import { workspacesApi } from '../../api/workspaces';
import apiClient, { ApiError } from '../../api/apiClient';
import PostCard from '../../components/feed/PostCard';
import CreatePostModal from '../../components/feed/CreatePostModal';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { FeedPost } from '../../types';

interface WorkspaceAccessInfo {
  workspaceName: string;
  privacy: string;
  autoAccept: boolean;
}

export default function WorkspacePostDetailPage() {
  const { postId } = useParams<{ slug: string; postId: string }>();
  const navigate   = useNavigate();
  const { workspace } = useWorkspace();

  const [post, setPost]             = useState<FeedPost | null>(null);
  const [loading, setLoading]       = useState(true);
  const [notFound, setNotFound]     = useState(false);
  const [accessInfo, setAccessInfo] = useState<WorkspaceAccessInfo | null>(null);
  const [editing, setEditing]       = useState(false);
  const [joining, setJoining]       = useState(false);
  const [joined, setJoined]         = useState(false);

  useEffect(() => {
    if (!postId) return;
    setLoading(true);
    setNotFound(false);
    setAccessInfo(null);

    feedApi.detail(Number(postId))
      .then(p => setPost(p))
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 403) {
          const data = err.data as Record<string, unknown>;
          if (data?.detail === 'workspace_access_required') {
            setAccessInfo({
              workspaceName: data.workspace_name as string,
              privacy:       data.workspace_privacy as string,
              autoAccept:    data.workspace_auto_accept as boolean,
            });
            return;
          }
        }
        setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [postId]);

  const handleJoin = async () => {
    if (!accessInfo || !workspace) return;
    setJoining(true);
    try {
      await apiClient.initCsrf();
      await workspacesApi.join(workspace.id);
      setJoined(true);
    } finally {
      setJoining(false);
    }
  };

  const wsHome = workspace?.slug ? `/w/${workspace.slug}` : '/workspaces';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-[13px] text-gray-400">Loading post…</p>
      </div>
    );
  }

  if (accessInfo) {
    const isPrivate = accessInfo.privacy === 'private' || accessInfo.privacy === 'secret';
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-5">
          {isPrivate ? <Lock size={24} className="text-gray-400" /> : <Users size={24} className="text-gray-500" />}
        </div>
        <h2 className="text-[16px] font-bold text-gray-900 mb-2">
          {isPrivate ? 'Private workspace' : 'Members only'}
        </h2>
        <p className="text-[13px] text-gray-500 mb-1">This post belongs to <span className="font-semibold text-gray-800">{accessInfo.workspaceName}</span></p>
        <p className="text-[12.5px] text-gray-400 mb-6">
          {joined
            ? accessInfo.autoAccept ? 'Joined! You can now view the post.' : 'Request sent. Once approved you can view this post.'
            : isPrivate ? 'This workspace is private. You need an invitation to join.' : 'Join this workspace to view its posts.'}
        </p>
        <div className="flex flex-col items-center gap-3">
          {!isPrivate && !joined && (
            <button onClick={handleJoin} disabled={joining}
              className="px-5 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[13px] font-semibold rounded-xl transition-colors">
              {joining ? 'Sending…' : accessInfo.autoAccept ? 'Join workspace' : 'Request to join'}
            </button>
          )}
          <button onClick={() => navigate(wsHome)}
            className="flex items-center gap-1.5 text-[13px] text-gray-400 hover:text-gray-600 transition-colors">
            <ArrowLeft size={13} /> Back to workspace
          </button>
        </div>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <p className="text-[15px] font-semibold text-gray-700 mb-2">Post not found</p>
        <p className="text-[13px] text-gray-400 mb-6">It may have been deleted or you don't have access.</p>
        <button onClick={() => navigate(wsHome)} className="text-[13px] text-primary-600 hover:underline font-medium">
          ← Back to workspace
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <button
        onClick={() => navigate(wsHome)}
        className="flex items-center gap-1.5 text-[12.5px] text-gray-400 hover:text-gray-700 font-medium mb-5 transition-colors group"
      >
        <ArrowLeft size={13} className="group-hover:-translate-x-0.5 transition-transform" />
        Back to {workspace?.name ?? 'workspace'}
      </button>

      <PostCard
        post={post}
        onUpdate={updated => setPost(updated)}
        onDelete={() => navigate(wsHome)}
        onEdit={() => setEditing(true)}
      />

      {editing && (
        <CreatePostModal
          mode="edit"
          initial={post}
          onClose={() => setEditing(false)}
          onSaved={updated => { setPost(updated); setEditing(false); }}
        />
      )}
    </div>
  );
}
