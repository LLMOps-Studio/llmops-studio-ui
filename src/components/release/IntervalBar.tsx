import { cn } from '../../lib/utils';
import { t } from '../../i18n';

interface IntervalBarProps {
  lower: number;
  upper: number;
  point: number;
  threshold?: number | null;
  pass?: boolean;
  /** Visible range of the scale, as proportions. */
  min?: number;
  max?: number;
}

/**
 * A Wilson interval on a scale, with its point estimate and the threshold
 * that the lower bound must clear.
 */
export function IntervalBar({ lower, upper, point, threshold, pass = true, min = 0.5, max = 1 }: IntervalBarProps) {
  const at = (value: number) => `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`;
  const width = `calc(${at(upper)} - ${at(lower)})`;
  return (
    <div className="relative h-5 w-full min-w-32" role="img" aria-label={t('interval {0} to {1}', lower.toFixed(3), upper.toFixed(3))}>
      <div className="absolute inset-x-0 top-[9px] h-0.5 rounded bg-track" />
      <div className={cn('absolute top-1.5 h-2 rounded', pass ? 'bg-pass-bar' : 'bg-fail-bar')} style={{ left: at(lower), width }} />
      <div className="absolute top-1 size-3 -translate-x-1/2 rounded-full bg-strong" style={{ left: at(point) }} />
      {threshold !== null && threshold !== undefined && (
        <div className="absolute -top-0.5 bottom-[-2px] w-0.5 -translate-x-1/2 bg-[#ef4444]" style={{ left: at(threshold) }} />
      )}
    </div>
  );
}
