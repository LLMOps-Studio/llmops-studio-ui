import { useState } from 'react';
import { Link } from 'react-router';
import { useFleet, useFleetPage, useProjects, useRecentGates, useSystemStatus, type FleetQuery } from '../api/queries';
import type { AgentType, FleetEntry, GateRun } from '../api/types';
import { GateLink, headlineRate, Kpi, RateCell } from '../components/release';
import { Button, Card, EmptyState, ErrorState, Mono, PageHeader, SelectField, Spinner, StageBadge, VerdictBadge } from '../components/ui';
import { Page } from '../layout/AppShell';
import { GettingStarted } from '../onboarding/GettingStarted';
import { formatSeconds } from '../lib/format';
import { useSelectedProject } from '../projects/ProjectContext';

const WEEK_MS = 7 * 24 * 3600 * 1000;
const PAGE_SIZE = 25;
const AGENT_TYPES: AgentType[] = ['extraction', 'rag', 'chat', 'tool', 'code', 'batch'];
const VERDICTS = ['PASS', 'FAIL', 'ERROR', 'none'] as const;

export function FleetPage() {
  const fleet = useFleet();
  const gates = useRecentGates(200);
  const system = useSystemStatus();
  const allProjects = useSelectedProject() === null;
  const [query, setQuery] = useState<FleetQuery>({ project: '', agentType: '', verdict: '', offset: 0, limit: PAGE_SIZE });
  const page = useFleetPage(query);
  const projects = useProjects();
  // A new filter starts at the first page.
  const filter = (change: Partial<FleetQuery>) => setQuery((current) => ({ ...current, ...change, offset: 0 }));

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
          <div className="flex flex-wrap items-end gap-4 border-b border-line p-4">
            {allProjects && (
              <SelectField label="Project" value={query.project} onChange={(event) => filter({ project: event.target.value })}>
                <option value="">All projects</option>
                {(projects.data ?? [])
                  .filter((project) => project.member)
                  .map((project) => (
                    <option key={project.slug} value={project.slug}>
                      {project.name}
                    </option>
                  ))}
              </SelectField>
            )}
            <SelectField label="Agent type" value={query.agentType} onChange={(event) => filter({ agentType: event.target.value as AgentType | '' })}>
              <option value="">All types</option>
              {AGENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </SelectField>
            <SelectField label="Last verdict" value={query.verdict} onChange={(event) => filter({ verdict: event.target.value })}>
              <option value="">All verdicts</option>
              {VERDICTS.map((verdict) => (
                <option key={verdict} value={verdict}>
                  {verdict === 'none' ? 'No gate yet' : verdict}
                </option>
              ))}
            </SelectField>
          </div>
          {page.error ? (
            <ErrorState error={page.error} />
          ) : page.isPending ? (
            <Spinner />
          ) : (
            <>
              <FleetTable entries={page.data.entries} showProject={allProjects} />
              <FleetPager query={query} total={page.data.total} onChange={(offset) => setQuery((current) => ({ ...current, offset }))} />
            </>
          )}
        </Card>
      )}
    </Page>
  );
}

function FleetPager({ query, total, onChange }: { query: FleetQuery; total: number; onChange: (offset: number) => void }) {
  if (total === 0) return <p className="p-4 text-sm text-ink-muted">No agent version matches the filters.</p>;
  const last = Math.min(query.offset + query.limit, total);
  return (
    <div className="flex items-center justify-between border-t border-line p-3 text-sm text-ink-muted">
      <span>
        {query.offset + 1}–{last} of {total}
      </span>
      <div className="flex gap-2">
        <Button size="sm" disabled={query.offset === 0} onClick={() => onChange(Math.max(0, query.offset - query.limit))}>
          Previous
        </Button>
        <Button size="sm" disabled={last >= total} onClick={() => onChange(query.offset + query.limit)}>
          Next
        </Button>
      </div>
    </div>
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
      <Kpi label="Candidates" value={entries.filter((entry) => entry.stage === 'candidate').length} hint="waiting for promotion" help="candidate" />
      <Kpi label="Gates passed, 7 days" value={`${passed}/${week.length}`} hint={running ? `${running} running now` : 'none running'} help="gatesPassed" />
      <Kpi label="Gateway egress" value={gateway ?? 'unreachable'} hint="model traffic policy" help="egress" />
    </div>
  );
}

/** Each agent version as a card: stage, the figures of its latest gate and the gate itself. */
function FleetTable({ entries, showProject }: { entries: FleetEntry[]; showProject: boolean }) {
  return (
    <ul aria-label="Agent versions" className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
      {entries.map((entry) => {
        const summary = entry.gate?.summary;
        const paired = summary?.checks.find((check) => check.kind === 'paired');
        const figures = [
          { label: 'Schema', rate: headlineRate(summary, 'schema_valid', 'json_valid') },
          { label: 'Accuracy', rate: headlineRate(summary, 'match') },
          { label: 'Determinism', rate: headlineRate(summary, 'determinism') },
        ];
        return (
          <li
            key={entry.ref}
            className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg"
          >
            <div className="flex items-start gap-3">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-950 text-xs font-bold text-primary-300 uppercase">
                {entry.agent.slice(0, 2)}
              </span>
              <div className="min-w-0 flex-1">
                <Link to={`/agents/${entry.project}/${entry.agent}?v=${entry.number}`} className="block truncate text-ink hover:text-primary-300">
                  <Mono>{entry.ref}</Mono>
                </Link>
                <p className="mt-0.5 truncate text-xs text-ink-muted">
                  {showProject && <>{entry.project} · </>}
                  {entry.agent_type} · <Mono className="text-xs">{entry.model}</Mono>
                </p>
              </div>
              <StageBadge stage={entry.stage} />
            </div>
            <dl className="grid grid-cols-3 gap-2">
              {figures.map((figure) => (
                <div key={figure.label} className="rounded-lg bg-raised/50 p-2">
                  <dt className="text-[11px] tracking-wide text-ink-muted uppercase">{figure.label}</dt>
                  <dd className="mt-1">
                    <RateCell rate={figure.rate} />
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-3 text-xs text-ink-muted">
              <div className="space-y-1">
                <p>
                  p50 / p95{' '}
                  {summary?.latency ? (
                    <Mono className="text-ink-soft">
                      {formatSeconds(summary.latency.p50)} / {formatSeconds(summary.latency.p95)}
                    </Mono>
                  ) : (
                    <span>–</span>
                  )}
                </p>
                <p className="flex items-center gap-1.5">
                  vs baseline {paired ? <VerdictBadge verdict={paired.verdict} /> : <span>no baseline</span>}
                </p>
              </div>
              <GateLink gate={entry.gate} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
