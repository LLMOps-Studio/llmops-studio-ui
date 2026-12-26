import { Link, useNavigate } from 'react-router';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, StateChip, Table, Td, Th, type StateTone } from '../components/ui';
import { t } from '../i18n';
import { formatAgo, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import type { AgentRelease, AgentState } from './AgentRelease';
import type { NightResults } from './NightResults';

/** What a person does with an agent in this state. */
const ACTIONS: Partial<Record<AgentState, { label: string; state: string; tone: StateTone }>> = {
  fails: { label: t('Review'), state: t('FAILS'), tone: 'bad' },
  unchecked: { label: t('Review'), state: t('NOT CHECKED'), tone: 'late' },
  approve: { label: t('Decide'), state: t('TO APPROVE'), tone: 'wait' },
  close: { label: t('Open'), state: t('CLOSE TO LIMIT'), tone: 'wait' },
  running: { label: t('Open'), state: t('RUNNING'), tone: 'wait' },
};

interface FleetTableProps {
  agents: AgentRelease[];
  owners: Map<string, string>;
  night: NightResults;
  showProject: boolean;
}

/** One line per agent. The caller gives the order. */
export function FleetTable({ agents, owners, night, showProject }: FleetTableProps) {
  const navigate = useNavigate();
  return (
    <Table aria-label={t('Agents')}>
      <thead>
        <tr>
          <Th>{t('Agent')}</Th>
          <Th>{t('Live')}</Th>
          <Th>{t('Candidate')}</Th>
          <Th className="min-w-44">{t('Match, low end and limit')}</Th>
          <Th>p95</Th>
          <Th>{t('Nightly')}</Th>
          <Th>{t('Owner')}</Th>
          <Th>
            <span className="sr-only">{t('Next')}</span>
          </Th>
        </tr>
      </thead>
      <tbody>
        {agents.map((agent) => {
          const { head, waiting } = agent;
          const action = ACTIONS[agent.state];
          const page = `/agents/${head.project}/${head.agent}`;
          const to = agent.state === 'approve' && waiting ? `${page}?v=${waiting.number}` : page;
          const latency = agent.summary?.latency;
          const checked = night.of(head.ref);
          return (
            <tr key={agent.key} className={cn('cursor-pointer', agent.waits && 'bg-amber-soft/35')} onClick={(event) => (event.target as HTMLElement).closest('a') === null && navigate(to)}>
              <Td>
                <Link to={page} className="font-semibold text-strong hover:underline">
                  {head.agent}
                </Link>
                <span className="block text-xs text-ink-muted">{showProject ? `${head.project} · ${head.agent_type}` : head.agent_type}</span>
              </Td>
              <Td className="font-semibold text-strong">{head.stage === 'production' ? `v${head.number}` : '–'}</Td>
              <Td className="whitespace-nowrap">
                {waiting ? (
                  <>
                    <span className="font-semibold text-strong">v{waiting.number}</span>
                    {waiting.gate && <span className="text-xs text-ink-muted"> · {formatAgo(waiting.gate.created_at)}</span>}
                    {waiting.gate && waiting.gate.verdict !== 'PASS' && <span className="block text-xs text-fail">{t(waiting.gate.verdict?.replaceAll('_', ' ') ?? 'RUNNING')}</span>}
                  </>
                ) : (
                  '–'
                )}
              </Td>
              <Td>
                <Match agent={agent} />
                {agent.state === 'unchecked' && agent.lastPassed && <span className="block text-xs text-late">{agent.lastPassed}</span>}
              </Td>
              <Td className="font-mono whitespace-nowrap">{latency ? formatSeconds(latency.p95) : '–'}</Td>
              <Td className={cn('whitespace-nowrap', checked?.bad && 'text-fail')}>{checked?.text ?? '–'}</Td>
              <Td className="whitespace-nowrap">{owners.get(agent.key) ?? '–'}</Td>
              <Td>
                <span className="flex items-center justify-end gap-2.5">
                  {action && <StateChip tone={action.tone}>{action.state}</StateChip>}
                  <Link to={to} aria-label={`${action?.label ?? t('Open')}: ${head.agent}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, agent.waits ? BUTTON_VARIANTS.primary : BUTTON_VARIANTS.secondary)}>
                    {action?.label ?? t('Open')}
                  </Link>
                </span>
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

/** The proven part of the rate against its limit: the low end must be over it. */
function Match({ agent }: { agent: AgentRelease }) {
  const { rate, head } = agent;
  if (!rate) return <span className="text-xs text-ink-muted">{head.gate ? t('no rate') : t('no gate yet')}</span>;
  const limit = rate.check?.threshold;
  const short = limit !== null && limit !== undefined && rate.rate.lower < limit;
  return (
    <span className="flex items-baseline gap-2 font-mono" title={`${rate.label} ${rate.rate.proportion.toFixed(2)} [${rate.rate.lower.toFixed(2)}, ${rate.rate.upper.toFixed(2)}] · n=${rate.rate.n}`}>
      <span className={short ? 'text-fail' : 'text-strong'}>{rate.rate.lower.toFixed(2)}</span>
      {limit !== null && limit !== undefined && <span className="text-xs text-ink-muted">{t('limit {0}', limit.toFixed(2))}</span>}
    </span>
  );
}
