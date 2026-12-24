import { useState } from 'react';
import { Link } from 'react-router';
import { useAgents, useFleet, useNight, useNights } from '../api/queries';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, Chips, EmptyState, ErrorState, Mono, PageHeader, Pager, SearchBox, Spinner } from '../components/ui';
import { AgentRelease } from '../fleet/AgentRelease';
import { FleetTable } from '../fleet/FleetTable';
import { NightResults } from '../fleet/NightResults';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { GettingStarted, SetupProgress } from '../onboarding/GettingStarted';
import { useSelectedProject, useWritableProjects } from '../projects/ProjectContext';

const PAGE = 25;
/** Up to this many agents fit on one screen: no search box. */
const SMALL = 10;
type Filter = 'all' | 'waiting' | 'live';

/** The agents of the project as a table, the worst first (canvas: Fleet). */
export function FleetPage() {
  const fleet = useFleet();
  const records = useAgents();
  const nights = useNights();
  const night = useNight(nights.data?.[0]?.id ?? null);
  const allProjects = useSelectedProject() === null;
  const writable = useWritableProjects('agent.create');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const agents = AgentRelease.fromFleet(fleet.data ?? []);
  const wanted = search.trim().toLowerCase();
  const found = agents.filter((agent) => agent.key.toLowerCase().includes(wanted));
  const waiting = found.filter((agent) => agent.waits);
  const live = found.filter((agent) => agent.head.stage === 'production');
  const shown = { all: found, waiting, live }[filter];
  const owners = new Map((records.data ?? []).flatMap((agent) => (agent.owner ? [[`${agent.project}/${agent.slug}`, agent.owner] as const] : [])));
  const filtered = (change: () => void) => {
    change();
    setOffset(0);
  };

  return (
    <Page>
      <PageHeader
        title={t('Fleet')}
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
            <Chips
              label={t('Show agents')}
              value={filter}
              onChange={(value) => filtered(() => setFilter(value))}
              options={[
                { value: 'all', label: t('All {0}', found.length) },
                { value: 'waiting', label: t('Waiting for you {0}', waiting.length) },
                { value: 'live', label: t('Live {0}', live.length) },
              ]}
            />
            <span className="flex-1" />
            {agents.length > SMALL && <SearchBox label={t('Find an agent')} value={search} onChange={(text) => filtered(() => setSearch(text))} />}
          </div>
          {shown.length === 0 ? (
            <p className="text-sm text-ink-muted">{t('No agent matches the filter.')}</p>
          ) : (
            <Card className="overflow-hidden">
              <FleetTable agents={AgentRelease.worstFirst(shown).slice(offset, offset + PAGE)} owners={owners} night={new NightResults(night.data)} showProject={allProjects} />
            </Card>
          )}
          <Pager offset={offset} limit={PAGE} total={shown.length} onChange={setOffset} />
        </>
      )}
    </Page>
  );
}
