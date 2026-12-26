import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type StateTone = 'good' | 'wait' | 'bad' | 'late' | 'none';

const TONES: Record<StateTone, string> = {
  good: 'bg-pass-bg text-pass',
  wait: 'bg-run-bg text-run',
  bad: 'bg-fail-bg text-fail',
  // It was good before, and nobody knows if it still is.
  late: 'bg-late-bg text-late',
  none: 'bg-nd-bg text-nd',
};

export function StateChip({ tone, children, className }: { tone: StateTone; children: ReactNode; className?: string }) {
  return <span className={cn('rounded-full px-[9px] py-[3px] text-[11px] font-bold whitespace-nowrap', TONES[tone], className)}>{children}</span>;
}

/** Where the thing of the page stands, in one word and one line, with what to do on the right. */
export function StateBar({ label, state, tone, line, children }: { label: string; state: ReactNode; tone: StateTone; line: ReactNode; children?: ReactNode }) {
  return (
    <section aria-label={label} className="eb-enter flex min-h-[62px] flex-wrap items-center gap-x-3 gap-y-2.5 rounded-2xl border border-line bg-surface px-5 py-3 text-[13px]">
      <StateChip tone={tone}>{state}</StateChip>
      <span role="status" className="min-w-40 flex-1 text-ink-soft">
        {line}
      </span>
      {children}
    </section>
  );
}
