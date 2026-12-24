import { Wilson } from '../help/Wilson';
import { IntervalTrack } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

const ROWS = 20;
/** Seconds of some answers; the slow ones are at the right. */
const TIMES = [0.9, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.1, 2.6, 3.9];

/** An example of what a check looks at: rows, times or two versions. */
export function CheckPicture({ name, limit }: { name: string; limit?: number }) {
  const label = t('Example');
  if (name === 'latency')
    return (
      <div role="img" aria-label={label} className="flex h-16 items-end gap-1.5">
        {TIMES.map((seconds, index) => (
          <span key={seconds} style={{ height: `${(seconds / 4) * 100}%` }} className={cn('flex-1 rounded-t', index === TIMES.length - 1 ? 'bg-primary-500' : 'bg-done')} />
        ))}
      </div>
    );
  if (name === 'vs_baseline')
    return (
      <div role="group" aria-label={label} className="grid grid-cols-[84px_1fr] items-center gap-x-3 gap-y-3 text-xs text-ink-muted">
        {t('live version')}
        <IntervalTrack lower={0.8} upper={0.97} tone="nd" label={t('live version')} />
        {t('new version')}
        <IntervalTrack lower={0.77} upper={0.95} tone="pass" label={t('new version')} />
      </div>
    );
  const right = ROWS - 1;
  const band = Wilson.interval(right * 2, ROWS * 2);
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-5">
      <div className="flex gap-1">
        {Array.from({ length: ROWS }, (_, index) => (
          <span key={index} className={cn('h-3.5 flex-1 rounded-[3px]', index === 6 ? 'bg-fail-bar' : 'bg-pass-bar')} />
        ))}
      </div>
      <IntervalTrack lower={band.lower} upper={band.upper} threshold={limit} tone={limit !== undefined && band.lower < limit ? 'fail' : 'pass'} label={t('interval {0} to {1}', band.lower.toFixed(2), band.upper.toFixed(2))} />
    </div>
  );
}
