import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { feedApi } from '../../api/feed';
import apiClient from '../../api/apiClient';
import PostCard from '../../components/feed/PostCard';
import CreatePostModal from '../../components/feed/CreatePostModal';
import type { FeedPost } from '../../types';

export default function FeedPostDetailPage() {
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();

  const [post, setPost]       = useState<FeedPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!postId) return;
    setLoading(true);
    setNotFound(false);
    feedApi.detail(Number(postId))
      .then(p => setPost(p))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [postId]);

  const handleDelete = async (id: number) => {
    await apiClient.initCsrf();
    await feedApi.delete(id);
    navigate(-1);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-[13px] text-gray-400">Loading post…</p>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <p className="text-[15px] font-semibold text-gray-700 mb-2">Post not found</p>
        <p className="text-[13px] text-gray-400 mb-6">It may have been deleted or you don't have access.</p>
        <button onClick={() => navigate(-1)} className="text-[13px] text-primary-600 hover:underline font-medium">
          ← Go back
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-[13px] text-gray-500 hover:text-gray-800 font-medium mb-5 transition-colors"
      >
        <ArrowLeft size={14} /> Back
      </button>

      <PostCard
        post={post}
        onUpdate={updated => setPost(updated)}
        onDelete={handleDelete}
        onEdit={p => setEditing(true)}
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
