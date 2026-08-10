import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

const MAX_STACK = 50;

interface HistEntry {
  key:  string;
  path: string; // pathname + search
}

interface NavHistoryCtx {
  canGoBack:    boolean;
  canGoForward: boolean;
  backPath:     string | null;
  forwardPath:  string | null;
  goBack:    () => void;
  goForward: () => void;
}

const Ctx = createContext<NavHistoryCtx>({
  canGoBack: false, canGoForward: false,
  backPath: null,   forwardPath: null,
  goBack: () => {},  goForward: () => {},
});

export function NavHistoryProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate  = useNavigate();
  const navType   = useNavigationType(); // 'PUSH' | 'POP' | 'REPLACE'

  const [hist, setHist] = useState<{ entries: HistEntry[]; idx: number }>(() => ({
    entries: [{ key: location.key, path: location.pathname + location.search }],
    idx: 0,
  }));

  // Ref keeps keyboard handler stable without re-registering on every nav.
  const histRef = useRef(hist);
  histRef.current = hist;

  useEffect(() => {
    // Capture all values before the updater so the closure is never stale.
    const key  = location.key;
    const path = location.pathname + location.search;
    const type = navType;

    setHist(prev => {
      // POP — key already in our stack (browser back/forward or our buttons)
      const existingIdx = prev.entries.findIndex(e => e.key === key);
      if (existingIdx !== -1) {
        return { ...prev, idx: existingIdx };
      }

      if (type === 'REPLACE') {
        // Replace the current entry — don't grow the stack.
        // Covers: ProtectedRoute redirects, AuthCallback, post-signup redirect,
        // WorkspaceDetailPage slug redirect, and any navigate(path, {replace:true}).
        const newEntries = prev.entries.map((e, i) => (i === prev.idx ? { key, path } : e));
        return { ...prev, entries: newEntries };
      }

      // PUSH — new page; discard any forward entries, append, cap total size.
      let newEntries = [...prev.entries.slice(0, prev.idx + 1), { key, path }];
      if (newEntries.length > MAX_STACK) {
        newEntries = newEntries.slice(newEntries.length - MAX_STACK);
      }
      return { entries: newEntries, idx: newEntries.length - 1 };
    });
  }, [location.key, location.pathname, location.search, navType]);

  // ⌘[ / ⌘] only — Safari/VS Code style.
  // Intentionally excludes ⌘ArrowLeft/Right: those move the text cursor
  // to line-start/end on macOS and would break every input in the app.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!e.metaKey && !e.altKey) return;
      if (e.key === '[') {
        if (histRef.current.idx > 0) { e.preventDefault(); navigate(-1); }
      } else if (e.key === ']') {
        if (histRef.current.idx < histRef.current.entries.length - 1) { e.preventDefault(); navigate(1); }
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [navigate]);

  // Guards use histRef so callbacks stay stable across renders.
  const goBack = useCallback(() => {
    if (histRef.current.idx > 0) navigate(-1);
  }, [navigate]);

  const goForward = useCallback(() => {
    if (histRef.current.idx < histRef.current.entries.length - 1) navigate(1);
  }, [navigate]);

  const canGoBack    = hist.idx > 0;
  const canGoForward = hist.idx < hist.entries.length - 1;

  return (
    <Ctx.Provider value={{
      canGoBack,
      canGoForward,
      backPath:    canGoBack    ? hist.entries[hist.idx - 1].path : null,
      forwardPath: canGoForward ? hist.entries[hist.idx + 1].path : null,
      goBack,
      goForward,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export const useNavHistory = () => useContext(Ctx);
