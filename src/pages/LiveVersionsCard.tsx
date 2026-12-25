import { Link } from 'react-router';
import { useFleet, useNight } from '../api/queries';
import { Card, CardHeader, IntervalTrack, StateChip, Table, Td, Th, type StateTone } from '../components/ui';
import { AgentRelease, type AgentState } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';

const STATES: Partial<Record<AgentState, { word: string; tone: StateTone }>> = {
  fails: { word: t('FAILS'), tone: 'bad' },
  unchecked: { word: t('NOT CHECKED'), tone: 'late' },
  close: { word: t('CLOSE'), tone: 'wait' },
  running: { word: t('RUNNING'), tone: 'wait' },
};
const OK = { word: t('OK'), tone: 'good' as const };

/** Each live version: how good its last proof is, and what the last check did (canvas: Operate, Checks). */
export function LiveVersionsCard({ night }: { night: number | null }) {
  const fleet = useFleet();
  const report = useNight(night).data;
  const live = AgentRelease.worstFirst(AgentRelease.fromFleet(fleet.data ?? []).filter((agent) => agent.head.stage === 'production'));
  if (live.length === 0) return null;
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Live versions')} note={t('{0} live, {1} OK', live.length, live.filter((agent) => !STATES[agent.state]).length)} />
      <Table>
        <thead>
          <tr>
            <Th>{t('Version')}</Th>
            <Th>{t('State')}</Th>
            <Th>{t('Last proof')}</Th>
            <Th className="min-w-40">{t('Match and limit')}</Th>
            <Th>{t('Low end')}</Th>
            <Th>{t('Why')}</Th>
          </tr>
        </thead>
        <tbody>
          {live.map((agent) => {
            const { head, rate } = agent;
            const state = STATES[agent.state] ?? OK;
            const why = report?.entries.find((entry) => entry.version === head.ref)?.reason;
            return (
              <tr key={agent.key}>
                <Td className="font-semibold text-strong">
                  <Link to={`/agents/${head.project}/${head.agent}`} className="hover:underline">
                    {`${head.project}/${head.agent} v${head.number}`}
                  </Link>
                </Td>
                <Td>
                  <StateChip tone={state.tone}>{state.word}</StateChip>
                </Td>
                <Td className="whitespace-nowrap">{head.checked_at ? formatAgo(head.checked_at) : head.gate ? formatAgo(head.gate.created_at) : '–'}</Td>
                <Td>
                  {rate && (
                    <IntervalTrack
                      size="sm"
                      lower={rate.rate.lower}
                      upper={rate.rate.upper}
                      threshold={rate.check?.threshold}
                      tone={state.tone === 'bad' ? 'fail' : 'pass'}
                      label={t('interval {0} to {1}', rate.rate.lower.toFixed(2), rate.rate.upper.toFixed(2))}
                    />
                  )}
                </Td>
                <Td className="font-mono text-xs">{rate ? rate.rate.lower.toFixed(2) : '–'}</Td>
                <Td className="text-xs text-ink-muted">{agent.state === 'unchecked' && agent.lastPassed && <span className="block text-late">{agent.lastPassed}</span>}
                  {why ? t(why) : '–'}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
