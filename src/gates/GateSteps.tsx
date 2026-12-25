import { Check, CircleSlash, X } from 'lucide-react';
import { Card } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

export type StepState = 'waits' | 'runs' | 'done' | 'failed' | 'stopped';

export interface GateStep {
  name: string;
  state: StepState;
  what: string;
  /** Rows that have an answer, and all rows, while it works. */
  count?: { done: number; total: number };
}

export const STEP_NAMES = [t('Rows'), t('Answers'), t('Checks'), t('Verdict')] as const;

const LOOK: Record<StepState, { dot: string; bar: string; text: string }> = {
  waits: { dot: 'border-line-strong text-ink-muted', bar: 'bg-track', text: t('waits') },
  runs: { dot: 'border-primary-500 bg-primary-500 text-[#1e1b4b]', bar: 'bg-primary-500', text: t('runs') },
  done: { dot: 'border-done bg-done text-[#0b1220]', bar: 'bg-done', text: t('done') },
  failed: { dot: 'border-fail-bar bg-fail-bar text-white', bar: 'bg-fail-bar', text: t('failed') },
  stopped: { dot: 'border-line-strong bg-well text-ink-muted', bar: 'bg-track', text: t('stopped') },
};

/** The four steps of every gate, left to right. */
export function GateSteps({ steps, actions, cards = false, title = t('Steps') }: { steps: GateStep[]; actions?: React.ReactNode; cards?: boolean; title?: string }) {
  const started = steps.some((step) => step.state !== 'waits');
  const list = (
    <ol aria-label={title} className={cn('grid sm:grid-cols-4', cards ? 'gap-3' : 'gap-4')}>
      {steps.map((step, index) => {
        const look = LOOK[step.state];
        return (
          <li key={step.name} aria-current={step.state === 'runs' ? 'step' : undefined} className={cn('flex flex-col gap-2', cards && 'rounded-2xl border border-line bg-surface p-4')}>
            <span className="flex items-center gap-2">
              <span className={cn('grid size-6 shrink-0 place-items-center rounded-full border text-xs font-bold transition-colors duration-300', look.dot)}>
                {step.state === 'done' ? (
                  <Check aria-hidden className="size-3.5" />
                ) : step.state === 'failed' ? (
                  <X aria-hidden className="size-3.5" />
                ) : step.state === 'stopped' ? (
                  <CircleSlash aria-hidden className="size-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <span className="text-sm font-semibold text-strong">{step.name}</span>
              {started && <span className="text-xs text-ink-muted">{look.text}</span>}
            </span>
            {!(cards && !started) && (
            <span aria-hidden className="h-1 overflow-hidden rounded-[3px] bg-track">
              <span className={cn('block h-1 rounded-[3px] transition-colors duration-300', look.bar, step.state === 'runs' && 'eb-slide w-1/2')} />
            </span>
            )}
            <span className="text-xs leading-normal text-ink-muted">{step.what}</span>
          </li>
        );
      })}
    </ol>
  );
  if (cards) return list;
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-strong">{title}</h2>
        {actions}
      </div>
      {list}
    </Card>
  );
}
