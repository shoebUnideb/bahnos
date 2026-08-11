import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ConversationPage() {
  const { userId } = useParams<{ userId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const role = user?.role ?? 'student';
    let base = '/messages';
    if (role === 'mentor') base = '/mentor/messages';
    else if (role === 'admin' || role === 'superadmin') base = '/admin/messages';
    navigate(`${base}?with=${userId}`, { replace: true });
  }, [userId, user?.role, navigate]);

  return null;
}
