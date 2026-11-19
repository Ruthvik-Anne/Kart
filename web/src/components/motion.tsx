'use client';
import { animate, motion, useReducedMotion, type Variants } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * One animation vocabulary for the whole app: short, ease-out entrances that
 * never block reading, GPU-friendly properties (opacity/transform) only, and a
 * hard off-switch for people who ask their OS for reduced motion.
 */
export const EASE = [0.22, 1, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.38, ease: EASE } },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.32, ease: EASE } },
};

const staggerParent = (stagger: number, delay: number): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: stagger, delayChildren: delay } },
});

/** Fade + lift a block the first time it scrolls into view. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 10,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -60px 0px' }}
      transition={{ duration: 0.4, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Parent for a staggered list or grid. Children use <StaggerItem>. */
export function Stagger({
  children,
  className,
  stagger = 0.045,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
}) {
  return (
    <motion.div
      className={className}
      variants={staggerParent(stagger, delay)}
      initial="hidden"
      animate="show"
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} variants={reduce ? undefined : fadeUp}>
      {children}
    </motion.div>
  );
}

/** Hover lift + press feedback for cards and tiles. */
export function Lift({
  children,
  className,
  as = 'div',
  y = -3,
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'article' | 'section';
  y?: number;
}) {
  const reduce = useReducedMotion();
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      whileHover={reduce ? undefined : { y }}
      whileTap={reduce ? undefined : { scale: 0.995 }}
      transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.6 }}
    >
      {children}
    </Tag>
  );
}

/** Count-up for balances, stats and totals. Falls back to the plain value. */
export function AnimatedNumber({ value, className, duration = 0.7 }: { value: number; className?: string; duration?: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);

  useEffect(() => {
    if (reduce) { setShown(value); return; }
    const controls = animate(from.current, value, {
      duration,
      ease: EASE,
      onUpdate: v => setShown(Math.round(v)),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, duration, reduce]);

  return <span className={className}>{shown.toLocaleString('en-IN')}</span>;
}

/** Page-level entrance, replayed on navigation because the shell keys it by path. */
export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Pop-in for a counter badge when its number changes. */export function Bump({ children, value, className }: { children: ReactNode; value: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      key={value}
      className={className}
      initial={reduce ? false : { scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 22 }}
    >
      {children}
    </motion.span>
  );
}
