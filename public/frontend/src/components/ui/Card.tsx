import { motion } from 'framer-motion';
import type { ReactNode, CSSProperties } from 'react';

interface Props {
  children: ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  onClick?: () => void;
  hoverable?: boolean;
  style?: CSSProperties;
}

const PAD = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6' };

export default function Card({
  children,
  className = '',
  padding = 'md',
  onClick,
  hoverable = false,
  style,
}: Props) {
  const cls = [
    'bg-white rounded-lg border border-[#e0e0e0]',
    PAD[padding],
    hoverable ? 'cursor-pointer transition-colors hover:border-gray-300' : '',
    className,
  ].join(' ');

  if (hoverable) {
    return (
      <motion.div
        onClick={onClick}
        style={style}
        className={cls}
        initial={{ boxShadow: '0 0 0px rgba(0,0,0,0)' }}
        whileHover={{ y: -2, boxShadow: '0 4px 20px rgba(0,0,0,0.09)' }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <div onClick={onClick} style={style} className={cls}>
      {children}
    </div>
  );
}
