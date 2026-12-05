import type { RateSummary } from '../../api/types';
import { formatInterval, formatPercent } from '../../lib/format';
import { Mono } from '../ui';

/** A rate as "97.0%" with its 95% interval below it. */
export function RateCell({ rate }: { rate: RateSummary | undefined }) {
  if (!rate) return <span className="text-ink-muted">–</span>;
  return (
    <div className="leading-tight">
      <Mono className="text-ink">{formatPercent(rate.proportion)}</Mono>
      <p className="font-mono text-[11px] text-ink-muted">
        {formatInterval(rate.lower, rate.upper)} · n={rate.n}
      </p>
    </div>
  );
}
