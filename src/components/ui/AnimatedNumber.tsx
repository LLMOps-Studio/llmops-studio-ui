import { useEffect } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'motion/react';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
  duration?: number;
  className?: string;
}

// Counts up from 0 (or from its previous value, on updates) to `value`
// instead of snapping straight to it -- used anywhere a metric is the
// headline of a card (accuracy %, penalty %, etc).
export function AnimatedNumber({
  value,
  decimals = 1,
  suffix = '',
  duration = 0.8,
  className,
}: AnimatedNumberProps) {
  const motionValue = useMotionValue(0);
  const display = useTransform(motionValue, (latest) => `${latest.toFixed(decimals)}${suffix}`);

  useEffect(() => {
    const controls = animate(motionValue, value, { duration, ease: 'easeOut' });
    return () => controls.stop();
  }, [value, duration, motionValue]);

  return <motion.span className={className}>{display}</motion.span>;
}
