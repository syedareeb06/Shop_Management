import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';

function AnimatedRow({
  children,
  delay = 0,
  index,
  onMouseEnter,
  onClick,
}: {
  children: React.ReactNode;
  delay?: number;
  index: number;
  onMouseEnter?: () => void;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.2, once: true });
  return (
    <motion.div
      ref={ref}
      data-index={index}
      onMouseEnter={onMouseEnter}
      onClick={onClick}
      initial={{ scale: 0.96, opacity: 0, y: 8 }}
      animate={inView ? { scale: 1, opacity: 1, y: 0 } : { scale: 0.96, opacity: 0, y: 8 }}
      transition={{ duration: 0.24, delay: Math.min(delay, 0.25), ease: [0.22, 1, 0.36, 1] }}
      className="cursor-pointer"
    >
      {children}
    </motion.div>
  );
}

export interface AnimatedListProps<T> {
  items: T[];
  renderItem: (item: T, index: number, isSelected: boolean) => React.ReactNode;
  keyExtractor?: (item: T, index: number) => string | number;
  onItemSelect?: (item: T, index: number) => void;
  showGradients?: boolean;
  enableArrowNavigation?: boolean;
  maxHeight?: string;
  className?: string;
}

/** Smooth staggered AnimatedList with scroll fade gradients (reactbits.dev/c/components/animated-list). */
export default function AnimatedList<T>({
  items,
  renderItem,
  keyExtractor,
  onItemSelect,
  showGradients = true,
  enableArrowNavigation = false,
  maxHeight,
  className = '',
}: AnimatedListProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [topOpacity, setTopOpacity] = useState(0);
  const [bottomOpacity, setBottomOpacity] = useState(1);

  const updateGradients = (el: HTMLDivElement) => {
    const { scrollTop, scrollHeight, clientHeight } = el;
    setTopOpacity(Math.min(scrollTop / 36, 1));
    const rem = scrollHeight - (scrollTop + clientHeight);
    setBottomOpacity(scrollHeight <= clientHeight + 2 ? 0 : Math.min(rem / 36, 1));
  };

  useEffect(() => {
    if (listRef.current) updateGradients(listRef.current);
  }, [items.length]);

  useEffect(() => {
    if (!enableArrowNavigation) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, items.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter' && selectedIndex >= 0 && selectedIndex < items.length) {
        e.preventDefault();
        onItemSelect?.(items[selectedIndex], selectedIndex);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enableArrowNavigation, items, selectedIndex, onItemSelect]);

  return (
    <div className={`relative ${className}`}>
      <div
        ref={listRef}
        onScroll={e => updateGradients(e.currentTarget)}
        className="overflow-y-auto space-y-1"
        style={maxHeight ? { maxHeight } : undefined}
      >
        {items.map((item, i) => (
          <AnimatedRow
            key={keyExtractor ? keyExtractor(item, i) : i}
            index={i}
            delay={i * 0.035}
            onMouseEnter={() => setSelectedIndex(i)}
            onClick={() => {
              setSelectedIndex(i);
              onItemSelect?.(item, i);
            }}
          >
            {renderItem(item, i, selectedIndex === i)}
          </AnimatedRow>
        ))}
      </div>
      {showGradients && maxHeight && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-7 bg-gradient-to-b from-card dark:from-dcard to-transparent transition-opacity duration-200"
            style={{ opacity: topOpacity }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-card dark:from-dcard to-transparent transition-opacity duration-200"
            style={{ opacity: bottomOpacity }}
          />
        </>
      )}
    </div>
  );
}
