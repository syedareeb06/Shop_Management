import React from 'react';
import { motion } from 'framer-motion';

export interface ScrollStackProps {
  children: React.ReactNode[];
  itemGap?: number;
  stickyTop?: number;
  className?: string;
}

/** Layered ScrollStack card list (reactbits.dev/c/components/scroll-stack). */
export default function ScrollStack({
  children,
  itemGap = 14,
  stickyTop = 128,
  className = '',
}: ScrollStackProps) {
  const items = React.Children.toArray(children);
  return (
    <div className={`relative flex flex-col ${className}`} style={{ gap: itemGap }}>
      {items.map((child, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.32, delay: Math.min(i * 0.04, 0.2), ease: [0.22, 1, 0.36, 1] }}
          className="sticky"
          style={{
            top: stickyTop + i * 8,
            zIndex: i + 1,
          }}
        >
          {child}
        </motion.div>
      ))}
    </div>
  );
}
