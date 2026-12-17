import { Link } from 'react-router';
import { useFleet, useRecentGates, useSystemStatus } from '../api/queries';
import type { FleetEntry, GateRun } from '../api/types';
import { GateLink, headlineRate, Kpi, RateCell } from '../components/release';
import { Card, EmptyState, ErrorState, Mono, PageHeader, Spinner, StageBadge, Table, Td, Th, VerdictBadge } from '../components/ui';
import { Page } from '../layout/AppShell';
import { GettingStarted } from '../onboarding/GettingStarted';
import { formatSeconds } from '../lib/format';
import { useSelectedProject } from '../projects/ProjectContext';

const WEEK_MS = 7 * 24 * 3600 * 1000;

export function FleetPage() {
  const fleet = useFleet();
  const gates = useRecentGates(200);
  const system = useSystemStatus();
  const allProjects = useSelectedProject() === null;

  return (
    <Page>
      <PageHeader
        title="Fleet"
        description="Production and candidate versions of the agents of the selected project, with the figures of their latest gate run."
      />
      <GettingStarted />
      <FleetKpis entries={fleet.data ?? []} gates={gates.data ?? []} gateway={system.data?.gateway.egress_mode} />
      {fleet.error ? (
        <ErrorState error={fleet.error} />
      ) : fleet.isPending ? (
        <Spinner />
      ) : fleet.data.length === 0 ? (
        <Card>
          <EmptyState title="No agents yet.">
            Next step: <Link to="/agents" className="text-primary-300 hover:underline">register an agent</Link> in this project and push a version. For sample data, run{' '}
            <Mono>make demo</Mono>.
          </EmptyState>
        </Card>
      ) : (
        <Card>
          <FleetTable entries={fleet.data} showProject={allProjects} />
        </Card>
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
    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Kpi label="In production" value={entries.filter((entry) => entry.stage === 'production').length} hint="agent versions" />
      <Kpi label="Candidates" value={entries.filter((entry) => entry.stage === 'candidate').length} hint="waiting for promotion" />
      <Kpi label="Gates passed, 7 days" value={`${passed}/${week.length}`} hint={running ? `${running} running now` : 'none running'} />
      <Kpi label="Gateway egress" value={gateway ?? 'unreachable'} hint="model traffic policy" />
    </div>
  );
}

/** With "All projects", a Project column tells the rows apart. */
function FleetTable({ entries, showProject }: { entries: FleetEntry[]; showProject: boolean }) {
  return (
    <Table>
      <thead>
        <tr>
          {showProject && <Th>Project</Th>}
          <Th>Agent version</Th>
          <Th>Stage</Th>
          <Th>Schema compliance</Th>
          <Th>Task accuracy</Th>
          <Th>Determinism</Th>
          <Th>p50 / p95</Th>
          <Th>vs baseline</Th>
          <Th>Last gate</Th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => {
          const summary = entry.gate?.summary;
          const paired = summary?.checks.find((check) => check.kind === 'paired');
          return (
            <tr key={entry.ref} className="hover:bg-raised/50">
              {showProject && <Td>{entry.project}</Td>}
              <Td>
                <Link to={`/agents/${entry.project}/${entry.agent}?v=${entry.number}`} className="text-ink hover:text-primary-300">
                  <Mono>{entry.ref}</Mono>
                </Link>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {entry.agent_type} · <Mono className="text-xs">{entry.model}</Mono>
                </p>
              </Td>
              <Td>
                <StageBadge stage={entry.stage} />
              </Td>
              <Td>
                <RateCell rate={headlineRate(summary, 'schema_valid', 'json_valid')} />
              </Td>
              <Td>
                <RateCell rate={headlineRate(summary, 'match')} />
              </Td>
              <Td>
                <RateCell rate={headlineRate(summary, 'determinism')} />
              </Td>
              <Td>
                {summary?.latency ? (
                  <Mono>
                    {formatSeconds(summary.latency.p50)} / {formatSeconds(summary.latency.p95)}
                  </Mono>
                ) : (
                  <span className="text-ink-muted">–</span>
                )}
              </Td>
              <Td>{paired ? <VerdictBadge verdict={paired.verdict} /> : <span className="text-ink-muted">no baseline</span>}</Td>
              <Td>
                <GateLink gate={entry.gate} />
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
