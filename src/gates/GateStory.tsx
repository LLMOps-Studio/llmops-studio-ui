import type { GateRun, Run } from '../api/types';
import { Card, CardHeader, Progress, StateChip, type StateTone } from '../components/ui';
import { t } from '../i18n';
import { formatDate, formatSeconds } from '../lib/format';
import type { GateStep, StepState } from './GateSteps';

const CHIPS: Record<StepState, { word: string; tone: StateTone }> = {
  waits: { word: t('WAITS'), tone: 'none' },
  runs: { word: t('RUNS'), tone: 'wait' },
  done: { word: t('DONE'), tone: 'good' },
  failed: { word: t('FAILED'), tone: 'bad' },
  stopped: { word: t('STOPPED'), tone: 'none' },
};

/** The four steps of a gate, one under the other, with their state (canvas: Run). */
export function GateProgressCard({ steps }: { steps: GateStep[] }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Progress')} />
      <ol aria-label={t('Progress')}>
        {steps.map((step) => (
          <li
            key={step.name}
            aria-current={step.state === 'runs' ? 'step' : undefined}
            className="grid min-h-[46px] grid-cols-[1fr_96px] items-center gap-3.5 border-t border-line px-[18px] py-1.5 sm:grid-cols-[1.4fr_1fr_96px]"
          >
            <span className="flex flex-col">
              <span className="text-[13px] font-semibold text-strong">{step.name}</span>
              <span className="text-xs text-ink-muted">
                {step.count && <b className="font-semibold text-ink-soft">{t('{0} of {1} answers', step.count.done, step.count.total)} · </b>}
                {step.what}
              </span>
            </span>
            <span className="hidden sm:block">
              <Progress
                value={step.state === 'done' ? 1 : step.count ? step.count.done / step.count.total : step.state === 'runs' ? 0.5 : 0}
                tone={step.state === 'done' ? 'pass' : step.state === 'failed' ? 'fail' : 'run'}
                label={step.name}
              />
            </span>
            <span>
              <StateChip tone={CHIPS[step.state].tone}>{CHIPS[step.state].word}</StateChip>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Who started the gate, which node ended with an error, and how it ended. */
export function GateEvents({ gate, run }: { gate: GateRun; run: Run | undefined }) {
  const failed = run?.nodes.filter((node) => node.status === 'failed') ?? [];
  const seconds = run?.finished_at ? (new Date(run.finished_at).getTime() - new Date(run.created_at).getTime()) / 1000 : 0;
  const events: [when: string, who: string, what: string][] = [
    [gate.created_at, gate.created_by ?? t('schedule'), t('started gate #{0} ({1})', gate.id, gate.trigger)],
    ...failed.map((node): [string, string, string] => [node.finished_at ?? gate.created_at, node.node_id, node.error_message ?? t('failed')]),
  ];
  if (gate.verdict !== null && run?.finished_at) {
    const verdict = t(gate.verdict.replaceAll('_', ' '));
    events.push([run.finished_at, t('system'), seconds > 0 ? t('{0} after {1}', verdict, formatSeconds(seconds)) : verdict]);
  }
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('What happened')} />
      <ul>
        {events.reverse().map(([when, who, what], index) => (
          <li key={index} className="grid min-h-[42px] grid-cols-[150px_110px_1fr] items-center gap-3.5 border-t border-line px-[18px] py-1.5 text-[13px]">
            <span className="text-ink-muted">{formatDate(when)}</span>
            <span className="truncate font-semibold text-strong">{who}</span>
            <span className="min-w-0 break-words">{what}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
