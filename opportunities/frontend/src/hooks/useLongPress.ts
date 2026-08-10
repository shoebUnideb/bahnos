import { useRef } from 'react';

/**
 * Returns touch event handlers that fire `callback(x, y)` after the finger
 * has been held still for `delay` ms. Cancels if the finger moves more than
 * 10px — so normal scrolling is never blocked.
 */
export function useLongPress(
  callback: (x: number, y: number) => void,
  delay = 500,
) {
  const timerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const posRef    = useRef({ x: 0, y: 0 });
  const movedRef  = useRef(false);

  const start = (e: React.TouchEvent) => {
    movedRef.current = false;
    const t = e.touches[0];
    posRef.current = { x: t.clientX, y: t.clientY };
    timerRef.current = setTimeout(() => {
      if (!movedRef.current) callback(posRef.current.x, posRef.current.y);
    }, delay);
  };

  const move = (e: React.TouchEvent) => {
    const t = e.touches[0];
    const dx = Math.abs(t.clientX - posRef.current.x);
    const dy = Math.abs(t.clientY - posRef.current.y);
    if (dx > 10 || dy > 10) {
      movedRef.current = true;
      cancel();
    }
  };

  const cancel = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  return { onTouchStart: start, onTouchMove: move, onTouchEnd: cancel, onTouchCancel: cancel };
}
