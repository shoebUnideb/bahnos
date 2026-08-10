import { useEffect } from 'react';

interface Options {
  onNew: () => void;
  onDeleteSelected: () => void;
  onEscape: () => void;
  onSearch: () => void;
  enabled?: boolean;
}

// Returns true when the event target is an editable element (input, textarea, editor)
function isEditing(e: KeyboardEvent): boolean {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if ((e.target as HTMLElement)?.isContentEditable) return true;
  return false;
}

export function useCanvasShortcuts({ onNew, onDeleteSelected, onEscape, onSearch, enabled = true }: Options) {
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      // Cmd/Ctrl+K → search
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        onSearch();
        return;
      }

      if (isEditing(e)) return;

      switch (e.key) {
        case 'n':
        case 'N':
          e.preventDefault();
          onNew();
          break;

        case 'Delete':
        case 'Backspace':
          e.preventDefault();
          onDeleteSelected();
          break;

        case 'Escape':
          onEscape();
          break;
      }
    };

    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [enabled, onNew, onDeleteSelected, onEscape, onSearch]);
}
