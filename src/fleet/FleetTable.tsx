import { useNavigate, Link } from 'react-router';
import { IntervalTrack, Mono, PILL, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { formatAgo, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import type { AgentRelease, AgentState } from './AgentRelease';

const STATES: Record<AgentState, { label: string; pill: string; tone: 'pass' | 'fail' | 'nd' | 'run' }> = {
  fails: { label: t('FAILS'), pill: 'bg-fail-bg text-fail', tone: 'fail' },
  unchecked: { label: t('NOT CHECKED'), pill: 'bg-nd-bg text-nd', tone: 'nd' },
  approve: { label: t('TO APPROVE'), pill: 'bg-amber-soft text-link', tone: 'pass' },
  close: { label: t('CLOSE TO LIMIT'), pill: 'bg-amber-soft text-link', tone: 'pass' },
  running: { label: t('RUNNING'), pill: 'bg-run-bg text-run', tone: 'run' },
  ok: { label: t('OK'), pill: 'bg-pass-bg text-pass', tone: 'pass' },
  offline: { label: t('NOT LIVE'), pill: 'bg-nd-bg text-nd', tone: 'nd' },
};

/** One line per agent. The caller gives the order. */
export function FleetTable({ agents, showProject }: { agents: AgentRelease[]; showProject: boolean }) {
  const navigate = useNavigate();
  return (
    <Table aria-label={t('Agents')}>
      <thead>
        <tr>
          <Th>{t('Agent')}</Th>
          <Th>{t('State')}</Th>
          <Th>{t('Live')}</Th>
          <Th className="min-w-56">{t('Latest gate')}</Th>
          <Th>p95</Th>
          <Th>{t('Checked')}</Th>
          <Th>{t('Next')}</Th>
        </tr>
      </thead>
      <tbody>
        {agents.map((agent) => {
          const { head, rate } = agent;
          const state = STATES[agent.state];
          const to = `/agents/${head.project}/${head.agent}`;
          const latency = agent.summary?.latency;
          return (
            <tr key={agent.key} className="cursor-pointer hover:bg-raised/40" onClick={(event) => (event.target as HTMLElement).closest('a') === null && navigate(to)}>
              <Td>
                <Link to={to} className="font-semibold text-strong hover:underline">
                  {head.agent}
                </Link>
                <span className="block text-xs text-ink-muted">{showProject ? `${head.project} · ${head.agent_type}` : head.agent_type}</span>
              </Td>
              <Td>
                <span className={cn(PILL, state.pill)}>{state.label}</span>
              </Td>
              <Td>
                {head.stage === 'production' ? <Mono>v{head.number}</Mono> : '–'}
                <span className="block max-w-40 truncate text-xs text-ink-muted">{head.model}</span>
              </Td>
              <Td>
                {rate ? (
                  <span className="flex flex-col gap-1.5">
                    <span className="font-mono text-xs text-ink">
                      {`${rate.rate.proportion.toFixed(2)} [${rate.rate.lower.toFixed(2)}, ${rate.rate.upper.toFixed(2)}] · n=${rate.rate.n}`}
                    </span>
                    <IntervalTrack
                      size="sm"
                      lower={rate.rate.lower}
                      upper={rate.rate.upper}
                      threshold={rate.check?.threshold}
                      tone={head.gate?.verdict === 'FAIL' ? 'fail' : state.tone}
                      label={t('{0} interval {1} to {2}', rate.label, rate.rate.lower.toFixed(2), rate.rate.upper.toFixed(2))}
                    />
                  </span>
                ) : (
                  <span className="text-xs text-ink-muted">{head.gate ? t('no rate') : t('no gate yet')}</span>
                )}
              </Td>
              <Td className="whitespace-nowrap">{latency ? formatSeconds(latency.p95) : '–'}</Td>
              <Td className="whitespace-nowrap">{head.gate ? formatAgo(head.gate.created_at) : '–'}</Td>
              <Td>{agent.next}</Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
