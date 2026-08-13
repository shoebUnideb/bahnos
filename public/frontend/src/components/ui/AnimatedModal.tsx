import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import {
  backdropVariants,
  backdropTransition,
  dialogVariants,
  dialogTransition,
  searchModalVariants,
} from '../../lib/motionVariants';

interface BackdropProps {
  onClick?: () => void;
  zIndex?: string;
}

export function AnimatedBackdrop({ onClick, zIndex = 'z-40' }: BackdropProps) {
  return (
    <motion.div
      className={`fixed inset-0 bg-black/40 backdrop-blur-sm ${zIndex}`}
      onClick={onClick}
      variants={backdropVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={backdropTransition}
    />
  );
}

interface DialogProps {
  children: ReactNode;
  className?: string;
  zIndex?: string;
}

export function AnimatedDialog({ children, className = '', zIndex = 'z-50' }: DialogProps) {
  return (
    <div className={`fixed inset-0 ${zIndex} flex items-center justify-center p-6 pointer-events-none`}>
      <motion.div
        className={`pointer-events-auto ${className}`}
        variants={dialogVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={dialogTransition}
        onClick={e => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </div>
  );
}

interface SearchModalProps {
  onBackdropClick?: () => void;
  children: ReactNode;
}

export function AnimatedSearchModal({ onBackdropClick, children }: SearchModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
      <motion.div
        className="absolute inset-0 bg-black/50"
        variants={backdropVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={backdropTransition}
        onClick={onBackdropClick}
      />
      <motion.div
        className="relative w-full max-w-lg"
        variants={searchModalVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={dialogTransition}
      >
        {children}
      </motion.div>
    </div>
  );
}

// Re-export AnimatePresence for convenient use at callsites
export { AnimatePresence };
