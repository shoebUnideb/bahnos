import { useState, useEffect, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, Bell, Menu, User, LogOut } from 'lucide-react';
import { useNavHistory } from '../../context/NavHistoryContext';
import { useAuth } from '../../context/AuthContext';
import apiClient from '../../api/apiClient';
import GlobalSearchModal from '../ui/GlobalSearchModal';
import MobileNavDrawer from './MobileNavDrawer';

export default function MobileBottomBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { canGoBack, canGoForward, goBack, goForward } = useNavHistory();

  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const profileRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const fetch = async () => {
      try {
        const data = await apiClient.get<{ unread: number }>('/api/notifications/?limit=1');
        setUnread(data.unread);
      } catch { /* ignore */ }
    };
    if (user) {
      fetch();
      pollRef.current = setInterval(fetch, 30_000);
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [user]);

  // Close profile popup on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!user) return null;

  const initials = `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.toUpperCase() || user.username[0].toUpperCase();

  const profileRoute =
    user.role === 'student' ? '/student/profile' :
    user.role === 'mentor'  ? '/mentor/profile'  : '/admin/settings';

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <>
      {/* Bottom bar */}
      <div
        className="fixed bottom-0 left-0 right-0 z-50 flex lg:hidden items-center gap-1 px-2 h-14 bg-gray-100 border-t border-gray-200"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {/* Back */}
        <button
          onClick={goBack}
          disabled={!canGoBack}
          className={`p-2.5 rounded-lg transition-colors ${canGoBack ? 'text-gray-600 hover:bg-gray-200' : 'text-gray-300 cursor-not-allowed'}`}
        >
          <ChevronLeft size={18} />
        </button>

        {/* Forward */}
        <button
          onClick={goForward}
          disabled={!canGoForward}
          className={`p-2.5 rounded-lg transition-colors ${canGoForward ? 'text-gray-600 hover:bg-gray-200' : 'text-gray-300 cursor-not-allowed'}`}
        >
          <ChevronRight size={18} />
        </button>

        {/* Search — grows to fill space */}
        <button
          onClick={() => setSearchOpen(true)}
          className="flex-1 flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 rounded-lg text-[12px] text-gray-400 hover:border-gray-400 transition-colors shadow-sm min-w-0"
        >
          <Search size={13} className="shrink-0" />
          <span className="truncate">Search...</span>
        </button>

        {/* Bell */}
        <button
          onClick={() => navigate('/notifications')}
          className="relative p-2.5 rounded-lg text-gray-600 hover:bg-gray-200 transition-colors"
        >
          <Bell size={18} />
          {unread > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-[14px] h-3.5 px-0.5 bg-rose-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center ring-1 ring-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>

        {/* Profile */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => setProfileOpen(o => !o)}
            className="p-1.5 rounded-lg hover:bg-gray-200 transition-colors"
          >
            {user.profile_picture ? (
              <img src={user.profile_picture} alt="" className="w-7 h-7 rounded-md object-cover" />
            ) : (
              <div className="w-7 h-7 rounded-md bg-primary-600 text-white text-[10px] font-bold flex items-center justify-center">
                {initials}
              </div>
            )}
          </button>

          {profileOpen && (
            <div className="absolute bottom-full right-0 mb-2 w-44 bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 z-50">
              <button
                onClick={() => { setProfileOpen(false); navigate(profileRoute); }}
                className="flex items-center gap-2.5 w-full px-4 py-2.5 text-[13px] text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <User size={13} /> My Profile
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-[13px] text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut size={13} /> Log out
              </button>
            </div>
          )}
        </div>

        {/* Hamburger */}
        <button
          onClick={() => setDrawerOpen(true)}
          className="p-2.5 rounded-lg text-gray-600 hover:bg-gray-200 transition-colors"
        >
          <Menu size={18} />
        </button>
      </div>

      {/* Nav drawer */}
      <MobileNavDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Search modal */}
      <AnimatePresence>
        {searchOpen && <GlobalSearchModal key="search" onClose={() => setSearchOpen(false)} />}
      </AnimatePresence>
    </>
  );
}
