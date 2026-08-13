import type { Variants, Transition } from 'framer-motion';

// ── Page transitions ──────────────────────────────────────────────────────────
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit:    { opacity: 0, y: -4 },
};
export const pageTransition: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 30,
};

// ── Backdrop ──────────────────────────────────────────────────────────────────
export const backdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit:    { opacity: 0 },
};
export const backdropTransition: Transition = { duration: 0.15, ease: 'easeOut' };

// ── Dialog (centered, scale-in) ───────────────────────────────────────────────
export const dialogVariants: Variants = {
  initial: { opacity: 0, scale: 0.96, y: 4 },
  animate: { opacity: 1, scale: 1,    y: 0 },
  exit:    { opacity: 0, scale: 0.97, y: 2 },
};
export const dialogTransition: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 28,
};

// ── GlobalSearchModal — slides from top ───────────────────────────────────────
export const searchModalVariants: Variants = {
  initial: { opacity: 0, y: -16 },
  animate: { opacity: 1, y: 0 },
  exit:    { opacity: 0, y: -10 },
};

// ── List stagger ──────────────────────────────────────────────────────────────
export const listContainerVariants: Variants = {
  initial: {},
  animate: { transition: { staggerChildren: 0.04 } },
};
export const listItemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 360, damping: 28 },
  },
};

// ── Table rows (opacity only — avoids overflow-hidden clip) ───────────────────
export const tableRowVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.15 } },
};

// ── Feed composer expand/collapse ─────────────────────────────────────────────
export const composerExpandTransition: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 28,
};
