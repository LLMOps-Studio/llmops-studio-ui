import type { Stage } from '../../api/types';
import { cn } from '../../lib/utils';
import { t } from '../../i18n';

const VERDICTS: Record<string, { label: string; className: string }> = {
  PASS: { label: t('PASS'), className: 'bg-pass-bg text-pass' },
  FAIL: { label: t('FAIL'), className: 'bg-fail-bg text-fail' },
  NOT_ENOUGH_DATA: { label: t('NOT ENOUGH DATA'), className: 'bg-nd-bg text-nd' },
  ERROR: { label: t('ERROR'), className: 'bg-fail-bg text-fail' },
  STOPPED: { label: t('STOPPED'), className: 'bg-nd-bg text-nd' },
};

export const PILL = 'inline-flex items-center justify-center rounded-full px-2.5 py-[3px] text-[11px] font-bold whitespace-nowrap';

/** A gate verdict; `null` means the gate still runs. */
export function VerdictBadge({ verdict, className }: { verdict: string | null | undefined; className?: string }) {
  if (!verdict) return <span className={cn(PILL, 'bg-run-bg text-run', className)}>{t('RUNNING')}</span>;
  const style = VERDICTS[verdict] ?? { label: verdict, className: 'bg-nd-bg text-nd' };
  return <span className={cn(PILL, style.className, className)}>{style.label}</span>;
}

const STAGES: Record<Stage, string> = {
  dev: 'bg-well text-ink-muted',
  candidate: 'bg-amber-soft text-link',
  production: 'bg-chip text-chip-ink',
  retired: 'bg-transparent text-ink-muted line-through decoration-ink-muted/60',
};

export function StageBadge({ stage }: { stage: Stage }) {
  return <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-semibold', STAGES[stage])}>{t(stage)}</span>;
}

/** A plain tag on a well (canvas: kind, role, trigger). */
export function Tag({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('rounded-md bg-well px-2 py-0.5 text-[11px] text-ink-muted', className)}>{children}</span>;
}

/** A coloured dot with a short text (canvas: lab state, provider state, egress). */
export function StatusDot({ tone, children }: { tone: 'up' | 'warn' | 'off' | 'down'; children: React.ReactNode }) {
  const colour = { up: 'bg-[#22c55e]', warn: 'bg-primary-500', off: 'bg-ink-muted', down: 'bg-fail-bar' }[tone];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
      <span aria-hidden className={cn('size-2 rounded-full', colour)} />
      {children}
    </span>
  );
}
