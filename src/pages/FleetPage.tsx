import { useState } from 'react';
import { Link } from 'react-router';
import { useFleet, useRecentGates, useSystemStatus } from '../api/queries';
import type { FleetEntry, GateRun } from '../api/types';
import { Kpi } from '../components/release';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, Chips, EmptyState, ErrorState, Mono, PageHeader, Pager, SearchBox, Spinner } from '../components/ui';
import { AgentRelease } from '../fleet/AgentRelease';
import { FleetTable } from '../fleet/FleetTable';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { GettingStarted, SetupProgress } from '../onboarding/GettingStarted';
import { useSelectedProject, useWritableProjects } from '../projects/ProjectContext';
import { t } from '../i18n';

const PAGE = 25;
const WEEK_MS = 7 * 24 * 3600 * 1000;
type Filter = 'all' | 'attention' | 'candidates';

/** The agents of the project as a table, the worst first. */
export function FleetPage() {
  const fleet = useFleet();
  const gates = useRecentGates(200);
  const system = useSystemStatus();
  const allProjects = useSelectedProject() === null;
  const writable = useWritableProjects('agent.create');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const agents = AgentRelease.fromFleet(fleet.data ?? []);
  const wanted = search.trim().toLowerCase();
  const found = agents.filter((agent) => agent.key.toLowerCase().includes(wanted));
  const shown = found.filter((agent) => (filter === 'attention' ? agent.needsAttention : filter === 'candidates' ? Boolean(agent.candidate) || agent.head.stage === 'candidate' : true));

  return (
    <Page>
      <PageHeader
        title={t('Fleet')}
        description={t('Production and candidate versions of the agents in this project.')}
        actions={
          <>
            <SetupProgress />
            {writable.length > 0 && (
              <Link to="/agents" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
                {t('Register agent')}
              </Link>
            )}
          </>
        }
      />
      <GettingStarted />
      <FleetKpis entries={fleet.data ?? []} gates={gates.data ?? []} gateway={system.data?.gateway.egress_mode} />
      {fleet.error ? (
        <ErrorState error={fleet.error} />
      ) : fleet.isPending ? (
        <Spinner />
      ) : agents.length === 0 ? (
        <Card>
          <EmptyState title={t('No agents yet.')}>
            {t('Next step:')} <Link to="/agents" className="text-link hover:underline">{t('register an agent')}</Link> {t('in this project and push a version. For sample data, run')}{' '}
            <Mono>make demo</Mono>.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold text-strong">{t('Agents')}</h2>
            <span className="flex-1" />
            <SearchBox
              label={t('Find an agent')}
              value={search}
              onChange={(text) => {
                setSearch(text);
                setOffset(0);
              }}
            />
            <Chips
              label={t('Show agents')}
              value={filter}
              onChange={(value) => {
                setFilter(value);
                setOffset(0);
              }}
              options={[
                { value: 'all', label: t('All {0}', found.length) },
                { value: 'attention', label: t('Needs attention {0}', found.filter((agent) => agent.needsAttention).length) },
                { value: 'candidates', label: t('Candidates {0}', found.filter((agent) => agent.candidate || agent.head.stage === 'candidate').length) },
              ]}
            />
          </div>
          {shown.length === 0 ? (
            <p className="text-sm text-ink-muted">{t('No agent matches the filter.')}</p>
          ) : (
            <Card>
              <FleetTable agents={AgentRelease.worstFirst(shown).slice(offset, offset + PAGE)} showProject={allProjects} />
            </Card>
          )}
          <Pager offset={offset} limit={PAGE} total={shown.length} onChange={setOffset} />
        </>
      )}
    </Page>
  );
}

function FleetKpis({ entries, gates, gateway }: { entries: FleetEntry[]; gates: GateRun[]; gateway: string | null | undefined }) {
  const since = Date.now() - WEEK_MS;
  const week = gates.filter((gate) => gate.verdict !== null && new Date(gate.created_at).getTime() >= since);
  const passed = week.filter((gate) => gate.verdict === 'PASS').length;
  const running = gates.filter((gate) => gate.verdict === null).length;
  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      <Kpi label={t('In production')} value={entries.filter((entry) => entry.stage === 'production').length} hint={t('agent versions')} />
      <Kpi label={t('Candidates')} value={entries.filter((entry) => entry.stage === 'candidate').length} hint={t('waiting for promotion')} help="candidate" />
      <Kpi label={t('Gates passed, 7 days')} value={`${passed}/${week.length}`} hint={running ? t('{0} running now', running) : t('none running')} help="gatesPassed" />
      <Kpi
        label={t('Gateway egress')}
        value={gateway ?? 'unreachable'}
        hint={gateway === 'local-only' ? t('no data leaves the machine') : t('model traffic policy')}
        help="egress"
        mono
      />
    </div>
  );
}
