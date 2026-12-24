import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import type { GateRun } from '../api/types';
import { headlineRate } from '../components/release';
import { IntervalTrack, VerdictBadge } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import type { AgentGates } from './AgentGates';

const TONE = { PASS: 'pass', FAIL: 'fail', ERROR: 'fail', NOT_ENOUGH_DATA: 'nd', STOPPED: 'nd' } as const;
const BAR: Record<string, string> = { PASS: 'h-6 bg-pass-bar', FAIL: 'h-[11px] bg-fail-bar', ERROR: 'h-[11px] bg-fail-bar', RUNNING: 'h-4 bg-primary-500' };
const TREND = 14;
const OPEN = 5;
const TRIGGER = { manual: 'manual', ci: 'CI', nightly: 'nightly' } as const;

/** The rate of a gate with its interval, or how many rows are missing. */
export function gateFigure(gate: GateRun): string {
  if (gate.verdict === null) return t('running');
  const rate = headlineRate(gate.summary, 'match', 'schema_valid', 'json_valid', 'security_recall');
  if (!rate) return '–';
  const needed = gate.summary?.checks.find((check) => check.n_needed);
  const interval = `${rate.proportion.toFixed(2)} [${rate.lower.toFixed(2)}, ${rate.upper.toFixed(2)}]`;
  return gate.verdict === 'NOT_ENOUGH_DATA' && needed?.n_needed ? `${interval} · ${t('{0} of {1}', needed.n, needed.n_needed)}` : interval;
}

export function gateOrigin(gate: GateRun): string {
  return `${TRIGGER[gate.trigger]}${gate.created_by ? ` · ${gate.created_by}` : ''}`;
}

/** One agent: its last verdict, where the rate stands and its last gates as bars. */
export function AgentGateRow({ agent, type, open, showProject, onToggle }: { agent: AgentGates; type?: string; open: boolean; showProject: boolean; onToggle: () => void }) {
  const id = useId();
  const { newest } = agent;
  const rate = headlineRate(newest.summary, 'match', 'schema_valid', 'json_valid', 'security_recall');
  const limit = newest.summary?.checks.find((check) => check.name === rate?.name)?.threshold;
  const trend = agent.trend(TREND);
  const sub = [type, `v${newest.version.split('@v')[1]}`, formatAgo(newest.created_at)].filter(Boolean).join(' · ');
  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-surface">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className="flex w-full cursor-pointer flex-wrap items-center gap-x-[18px] gap-y-3 px-5 py-4 text-left hover:bg-raised/40">
        <VerdictBadge verdict={newest.verdict} className="w-[132px] justify-center py-[5px]" />
        <span className="flex min-w-40 flex-[1_1_170px] flex-col gap-[3px]">
          <span className="text-[15px] font-semibold text-strong">{showProject ? agent.key : agent.name}</span>
          <span className="text-xs text-ink-muted">{sub}</span>
        </span>
        <span className="flex min-w-48 flex-[1_1_220px] flex-col gap-1.5">
          <span className="font-mono text-xs text-ink-soft">{gateFigure(newest)}</span>
          <IntervalTrack
            size="sm"
            lower={rate?.lower ?? 0}
            upper={rate?.upper ?? 0}
            threshold={limit}
            tone={newest.verdict === null ? 'run' : (TONE[newest.verdict as keyof typeof TONE] ?? 'nd')}
            label={rate ? t('interval {0} to {1}', rate.lower.toFixed(2), rate.upper.toFixed(2)) : t('no rate')}
          />
        </span>
        <span role="img" aria-label={t('last {0} gates of {1}', trend.length, agent.name)} className="hidden h-[26px] w-[152px] items-end justify-end gap-[3px] sm:flex">
          {trend.map((gate) => (
            <span key={gate.id} title={`#${gate.id} ${gate.verdict ?? 'RUNNING'}`} className={cn('w-2 rounded-[3px]', BAR[gate.verdict ?? 'RUNNING'] ?? 'h-[11px] border border-ink-muted')} />
          ))}
        </span>
        <span className="flex w-[110px] items-center justify-end gap-1 text-[13px] text-ink-muted">
          {agent.gates.length === 1 ? t('1 gate') : t('{0} gates', agent.gates.length)}
          <ChevronDown aria-hidden className={cn('size-4 transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      {open && (
        <div id={id} className="eb-pop px-5 pb-3">
          <GateLines gates={agent.gates.slice(0, OPEN)} />
          <Link to={`/gates?view=time&agent=${agent.name}`} className="mt-2 inline-block text-[13px] text-link hover:underline">
            {t('All gates of {0}', agent.name)}
          </Link>
        </div>
      )}
    </li>
  );
}

/** Gates as plain lines; with `name` each line also says which agent. */
export function GateLines({ gates, name = false }: { gates: GateRun[]; name?: boolean }) {
  return (
    <ul aria-label={t('Gate runs')}>
      {gates.map((gate) => (
        <li key={gate.id} className="border-t border-line first:border-t-0">
          <Link to={`/gates/${gate.id}`} className="flex min-h-[46px] flex-wrap items-center gap-x-[18px] gap-y-1 py-2.5 text-[13px] hover:bg-raised/40">
            <VerdictBadge verdict={gate.verdict} className="w-[132px] justify-center" />
            <span className={cn('font-semibold text-strong', name ? 'min-w-[200px]' : 'w-[60px]')}>{name ? gate.version : `v${gate.version.split('@v')[1]}`}</span>
            <span className="min-w-40 flex-1 font-mono text-ink-soft">{gateFigure(gate)}</span>
            <span className="w-[130px] text-ink-muted">{gateOrigin(gate)}</span>
            <span className="w-[90px] text-right text-ink-muted">{formatAgo(gate.created_at)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
