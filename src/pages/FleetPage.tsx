import { useState } from 'react';
import { Link } from 'react-router';
import { useFleet, useRecentGates, useSystemStatus } from '../api/queries';
import type { FleetEntry, GateRun } from '../api/types';
import { Kpi } from '../components/release';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, Chips, EmptyState, ErrorState, IntervalTrack, Mono, PageHeader, Spinner, VerdictBadge } from '../components/ui';
import { AgentRelease } from '../fleet/AgentRelease';
import { Page } from '../layout/AppShell';
import { formatAgo, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { GettingStarted, SetupProgress } from '../onboarding/GettingStarted';
import { useSelectedProject, useWritableProjects } from '../projects/ProjectContext';

const WEEK_MS = 7 * 24 * 3600 * 1000;
type Filter = 'all' | 'attention' | 'candidates';

/** The agents of the project as cards (canvas: Fleet). */
export function FleetPage() {
  const fleet = useFleet();
  const gates = useRecentGates(200);
  const system = useSystemStatus();
  const allProjects = useSelectedProject() === null;
  const writable = useWritableProjects('agent.create');
  const [filter, setFilter] = useState<Filter>('all');
  const agents = AgentRelease.fromFleet(fleet.data ?? []);
  const shown = agents.filter((agent) => (filter === 'attention' ? agent.needsAttention : filter === 'candidates' ? Boolean(agent.candidate) || agent.head.stage === 'candidate' : true));

  return (
    <Page>
      <PageHeader
        title="Fleet"
        description="Production and candidate versions of the agents in this project."
        actions={
          <>
            <SetupProgress />
            {writable.length > 0 && (
              <Link to="/agents" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
                Register agent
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
          <EmptyState title="No agents yet.">
            Next step: <Link to="/agents" className="text-link hover:underline">register an agent</Link> in this project and push a version. For sample data, run{' '}
            <Mono>make demo</Mono>.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold text-strong">Agents</h2>
            <span className="flex-1" />
            <Chips
              label="Show agents"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: `All ${agents.length}` },
                { value: 'attention', label: `Needs attention ${agents.filter((agent) => agent.needsAttention).length}` },
                { value: 'candidates', label: `Candidates ${agents.filter((agent) => agent.candidate || agent.head.stage === 'candidate').length}` },
              ]}
            />
          </div>
          {shown.length === 0 ? (
            <p className="text-sm text-ink-muted">No agent matches the filter.</p>
          ) : (
            <ul aria-label="Agents" className="grid gap-4 lg:grid-cols-2">
              {shown.map((agent) => (
                <AgentCard key={agent.key} agent={agent} showProject={allProjects} />
              ))}
            </ul>
          )}
        </>
      )}
    </Page>
  );
}

const TONE = { PASS: 'pass', FAIL: 'fail', NOT_ENOUGH_DATA: 'nd', ERROR: 'fail' } as const;

function AgentCard({ agent, showProject }: { agent: AgentRelease; showProject: boolean }) {
  const { head } = agent;
  const headline = agent.rate;
  const latency = agent.summary?.latency;
  const tone = head.gate?.verdict === null ? 'run' : (TONE[head.gate?.verdict as keyof typeof TONE] ?? 'nd');
  const done = agent.stepsDone;
  return (
    <li>
      <Link
        to={`/agents/${head.project}/${head.agent}`}
        className="eb-enter flex h-full flex-col gap-3.5 rounded-[14px] border border-line bg-surface px-5 py-[18px] text-ink backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg"
      >
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-well text-[13px] font-bold text-strong uppercase">
            {initials(head.agent)}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-[15px] font-semibold text-strong">{head.agent}</span>
            <span className="truncate text-xs text-ink-muted">
              {showProject && <>{head.project} · </>}
              {head.agent_type} · {head.stage === 'production' ? 'production' : head.stage} <Mono className="text-xs">v{head.number}</Mono>
            </span>
          </div>
          <span className="flex-1" />
          {head.gate ? <VerdictBadge verdict={head.gate.verdict} /> : <span className="rounded-full bg-nd-bg px-2.5 py-[3px] text-[11px] font-bold text-nd">NO GATE</span>}
        </div>
        <div role="img" aria-label={`Release flow: ${done} of 5 steps done`} className="grid grid-cols-5 gap-1">
          {[0, 1, 2, 3, 4].map((step) => (
            <span key={step} className={cn('h-1 rounded-sm', step < done ? 'bg-done' : step === done ? 'bg-primary-500' : 'bg-track')} />
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs text-ink-muted">
            <span>{headline?.label ?? 'Match rate'}</span>
            <span className="font-mono text-ink">
              {headline ? `${headline.rate.proportion.toFixed(2)} [${headline.rate.lower.toFixed(2)}, ${headline.rate.upper.toFixed(2)}] · n=${headline.rate.n}` : 'no gate yet'}
            </span>
          </div>
          <IntervalTrack
            lower={headline?.rate.lower ?? 0}
            upper={headline?.rate.upper ?? 0}
            threshold={headline?.check?.threshold}
            tone={headline ? tone : 'nd'}
            label={headline ? `${headline.label} interval ${headline.rate.lower.toFixed(2)} to ${headline.rate.upper.toFixed(2)}` : 'no gate yet'}
          />
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
          <span>
            p95 <b className="font-semibold text-ink">{latency ? formatSeconds(latency.p95) : '–'}</b>
          </span>
          {head.gate && (
            <span>
              gate #{head.gate.id} · {formatAgo(head.gate.created_at)}
            </span>
          )}
          <span>{agent.next}</span>
        </div>
      </Link>
    </li>
  );
}

function initials(name: string): string {
  const parts = name.split(/[-_ ]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
}

function FleetKpis({ entries, gates, gateway }: { entries: FleetEntry[]; gates: GateRun[]; gateway: string | null | undefined }) {
  const since = Date.now() - WEEK_MS;
  const week = gates.filter((gate) => gate.verdict !== null && new Date(gate.created_at).getTime() >= since);
  const passed = week.filter((gate) => gate.verdict === 'PASS').length;
  const running = gates.filter((gate) => gate.verdict === null).length;
  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      <Kpi label="In production" value={entries.filter((entry) => entry.stage === 'production').length} hint="agent versions" />
      <Kpi label="Candidates" value={entries.filter((entry) => entry.stage === 'candidate').length} hint="waiting for promotion" help="candidate" />
      <Kpi label="Gates passed, 7 days" value={`${passed}/${week.length}`} hint={running ? `${running} running now` : 'none running'} help="gatesPassed" />
      <Kpi
        label="Gateway egress"
        value={gateway ?? 'unreachable'}
        hint={gateway === 'local-only' ? 'no data leaves the machine' : 'model traffic policy'}
        help="egress"
        mono
      />
    </div>
  );
}
