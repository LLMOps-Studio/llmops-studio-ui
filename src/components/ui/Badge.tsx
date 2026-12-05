import { Check, Loader2, Minus, X } from 'lucide-react';
import type { Stage } from '../../api/types';
import { cn } from '../../lib/utils';

const VERDICTS: Record<string, { label: string; className: string; icon: typeof Check }> = {
  PASS: { label: 'PASS', className: 'bg-pass-bg text-pass', icon: Check },
  FAIL: { label: 'FAIL', className: 'bg-fail-bg text-fail', icon: X },
  NOT_ENOUGH_DATA: { label: 'NOT ENOUGH DATA', className: 'bg-fail-bg text-warn', icon: Minus },
  ERROR: { label: 'ERROR', className: 'bg-fail-bg text-fail', icon: X },
};

/** A gate verdict; `null` means the gate still runs. */
export function VerdictBadge({ verdict }: { verdict: string | null | undefined }) {
  if (!verdict) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-run-bg px-2 py-0.5 text-xs font-semibold text-run">
        <Loader2 aria-hidden className="size-3 animate-spin" /> RUNNING
      </span>
    );
  }
  const style = VERDICTS[verdict] ?? { label: verdict, className: 'bg-raised text-ink-soft', icon: Minus };
  const Icon = style.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold', style.className)}>
      <Icon aria-hidden className="size-3" /> {style.label}
    </span>
  );
}

const STAGES: Record<Stage, string> = {
  dev: 'bg-raised text-ink-muted',
  candidate: 'bg-primary-950 text-primary-200',
  production: 'bg-[#27272a] text-ink',
  retired: 'bg-transparent text-ink-muted line-through decoration-ink-muted/60',
};

export function StageBadge({ stage }: { stage: Stage }) {
  return <span className={cn('rounded-md px-2 py-0.5 text-xs', STAGES[stage])}>{stage}</span>;
}
