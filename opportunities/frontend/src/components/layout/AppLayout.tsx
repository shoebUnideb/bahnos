import { useRef, useState, useCallback, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import Footer from './Footer';
import { OfflineBanner } from '../ui/OfflineBanner';

const MIN_WIDTH = 120;
const MAX_WIDTH = 360;
const DEFAULT_WIDTH = 204;
const COLLAPSED_WIDTH = 56;

export default function AppLayout() {
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar_collapsed') === 'true');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const location = useLocation();
  const dragging = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(DEFAULT_WIDTH);

  // Close mobile sidebar on navigation
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  // Track mobile breakpoint
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  const handleToggle = useCallback(() => {
    setCollapsed(c => {
      const next = !c;
      localStorage.setItem('sidebar_collapsed', String(next));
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

  const effectiveWidth = collapsed ? COLLAPSED_WIDTH : sidebarWidth;

  return (
    <div className="min-h-screen bg-white font-sans">
      <OfflineBanner />

      {/* Mobile sidebar backdrop */}
      {mobileOpen && (
        <div
          className="fixed top-0 inset-x-0 bottom-14 md:bottom-0 md:top-10 z-30 bg-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <Sidebar
        width={effectiveWidth}
        collapsed={collapsed}
        onToggle={handleToggle}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        isMobile={isMobile}
      />
      <Topbar onMobileMenuToggle={() => setMobileOpen(o => !o)} />

      {/* Drag handle — desktop only, when expanded */}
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
        className="mt-0 pb-14 md:pb-0 md:mt-10 flex flex-col min-h-[calc(100vh-40px)] transition-all duration-200"
        style={{ marginLeft: isMobile ? 0 : effectiveWidth }}
      >
        <main className="flex-1 p-3 md:p-5">
          <Outlet />
        </main>
        <div className="hidden md:block"><Footer /></div>
      </div>
    </div>
  );
}
