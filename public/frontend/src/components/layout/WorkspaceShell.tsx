import { useRef, useState, useCallback, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { pageVariants, pageTransition } from '../../lib/motionVariants';
import { WorkspaceProvider, useWorkspace } from '../../context/WorkspaceContext';
import WorkspaceSidebar from '../workspace/WorkspaceSidebar';
import WorkspaceLandingPage from '../../pages/workspace/WorkspaceLandingPage';
import WorkspaceNotFoundPage from '../../pages/errors/WorkspaceNotFoundPage';
import Topbar from './Topbar';
import Footer from './Footer';
import MobileBottomBar from './MobileBottomBar';
import OnboardingBanner from '../onboarding/OnboardingBanner';
import WorkspaceOnboardingForm from '../onboarding/WorkspaceOnboardingForm';
import { useAuth } from '../../context/AuthContext';
import { onboardingApi } from '../../api/onboarding';
import { workspacesApi } from '../../api/workspaces';
import { useMobile } from '../../hooks/useMobile';
import type { WorkspaceOnboardingQuestion, WorkspaceOnboardingAnswer } from '../../types';

const MIN_WIDTH = 120;
const MAX_WIDTH = 360;
const DEFAULT_WIDTH = 204;
const COLLAPSED_WIDTH = 56;

function WorkspaceShellInner() {
  const { workspace, loading, error, isMember } = useWorkspace();
  const { user } = useAuth();
  const isMobile = useMobile();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('ws_sidebar_collapsed') === 'true');
  const dragging = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(DEFAULT_WIDTH);

  const [showWsForm, setShowWsForm]                   = useState(false);
  const [wsQuestions, setWsQuestions]                 = useState<WorkspaceOnboardingQuestion[]>([]);
  const [wsAnswers, setWsAnswers]                     = useState<WorkspaceOnboardingAnswer[]>([]);
  const [wsOnboardingLoaded, setWsOnboardingLoaded]   = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // ── Global DM notifications ──────────────────────────────────────────────
  const prevUnread = useRef<Record<number, number>>({});
  useEffect(() => {
    if (!workspace || !user) return;

    // Request browser notification permission once
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    const check = () => {
      workspacesApi.getDMConversations(workspace.id).then(convs => {
        convs.forEach(conv => {
          const prev = prevUnread.current[conv.user.id] ?? conv.unread;
          if (conv.unread > prev) {
            const name = [conv.user.first_name, conv.user.last_name].filter(Boolean).join(' ') || conv.user.username;
            const body = conv.last_message || 'Sent you a message';
            if ('Notification' in window && Notification.permission === 'granted') {
              const n = new Notification(`${name} – ${workspace.name}`, {
                body,
                icon: '/favicon.ico',
                tag: `dm-${workspace.id}-${conv.user.id}`,
              });
              n.onclick = () => {
                window.focus();
                navigate(`/w/${workspace.slug}/chat?dm=${conv.user.id}`);
                n.close();
              };
            }
          }
          prevUnread.current[conv.user.id] = conv.unread;
        });
      }).catch(() => {});
    };

    check();
    const id = setInterval(check, 15_000);
    return () => clearInterval(id);
  }, [workspace?.id, user?.id]);

  useEffect(() => {
    if (!workspace || !isMember || user?.role !== 'student') return;
    Promise.all([
      onboardingApi.getQuestions(workspace.id),
      onboardingApi.getMyResponse(workspace.id),
    ]).then(([qs, ans]) => {
      setWsQuestions(qs);
      setWsAnswers(ans);
    }).catch(() => {}).finally(() => setWsOnboardingLoaded(true));
  }, [workspace?.id, isMember, user?.role]);

  const handleToggle = useCallback(() => {
    setCollapsed(c => {
      const next = !c;
      localStorage.setItem('ws_sidebar_collapsed', String(next));
      return next;
    });
  }, []);

  const onDragStart = useCallback((e: React.MouseEvent) => {
    dragging.current = true;
    startX.current = e.clientX;
    startWidth.current = sidebarWidth;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMouseMove = (ev: MouseEvent) => {
      if (!dragging.current) return;
      const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth.current + ev.clientX - startX.current));
      setSidebarWidth(next);
    };

    const onMouseUp = () => {
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [sidebarWidth]);

  const effectiveWidth = isMobile ? 0 : (collapsed ? COLLAPSED_WIDTH : sidebarWidth);

  // Expose sidebar width as a CSS variable so fixed overlays (modals) can center in the content area
  useEffect(() => {
    document.documentElement.style.setProperty('--ws-sidebar-w', `${effectiveWidth}px`);
  }, [effectiveWidth]);

  const answeredIds = new Set(wsAnswers.filter(a => a.answer_text.trim()).map(a => a.question));
  const hasUnanswered = wsOnboardingLoaded &&
    wsQuestions.length > 0 &&
    wsQuestions.some(q => !answeredIds.has(q.id));
  const showWsBanner = user?.role === 'student' && isMember && hasUnanswered;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8f8f8]">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-gray-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-[13px] text-gray-400">Loading workspace…</p>
        </div>
      </div>
    );
  }

  if (error || !workspace) {
    return <WorkspaceNotFoundPage />;
  }

  return (
    <div className="min-h-screen bg-white">
      <Topbar />
      <WorkspaceSidebar width={effectiveWidth} collapsed={collapsed} onToggle={handleToggle} />

      {/* Drag handle — only when expanded on desktop */}
      {!collapsed && !isMobile && (
        <div
          onMouseDown={onDragStart}
          className="fixed top-10 bottom-0 z-30 w-1 cursor-col-resize group"
          style={{ left: sidebarWidth - 1 }}
        >
          <div className="h-full w-full bg-transparent group-hover:bg-primary-400/40 transition-colors" />
        </div>
      )}

      <div
        className="lg:mt-10 flex flex-col min-h-[var(--shell-h)] pb-14 lg:pb-0 transition-all duration-200"
        style={{ marginLeft: isMobile ? 0 : effectiveWidth }}
      >
        {showWsBanner && (
          <OnboardingBanner
            message={`${workspace.name} has intake questions for you.`}
            ctaLabel="Answer questions →"
            onCta={() => setShowWsForm(true)}
          />
        )}
        <main className={`flex-1 ${location.pathname.endsWith('/canvas') ? '' : 'p-3 sm:p-4 lg:p-6'}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={pageTransition}
            >
              {!isMember ? <WorkspaceLandingPage /> : <Outlet />}
            </motion.div>
          </AnimatePresence>
        </main>
        <Footer />
      </div>

      {showWsForm && (
        <WorkspaceOnboardingForm
          workspaceId={workspace.id}
          onClose={() => setShowWsForm(false)}
          onSaved={() => {
            setWsAnswers(prev => {
              const existing = new Map(prev.map(a => [a.question, a]));
              wsQuestions.forEach(q => {
                if (!existing.has(q.id)) {
                  existing.set(q.id, { question: q.id, answer_text: ' ' });
                }
              });
              return Array.from(existing.values());
            });
            onboardingApi.getMyResponse(workspace.id).then(setWsAnswers).catch(() => {});
          }}
        />
      )}

      <MobileBottomBar />
    </div>
  );
}

export default function WorkspaceShell() {
  return (
    <WorkspaceProvider>
      <WorkspaceShellInner />
    </WorkspaceProvider>
  );
}
