import { useQueryClient } from '@tanstack/react-query';
import { Download, RotateCw, Workflow } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { keys, useGate, useRun, useStartGate } from '../api/queries';
import { useRunEvents } from '../api/runEvents';
import type { GateRun, Run } from '../api/types';
import { useAccess } from '../auth/session';
import { CheckTable, InputChanges, ResolvedInputs, UsageCard, metricLabel } from '../components/release';
import { Button, Card, CardHeader, ErrorState, Mono, Spinner, Table, Td, Th, VerdictBadge, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatDate, formatSeconds, suiteName } from '../lib/format';
import { GateReport } from '../lib/gateReport';
import { cn } from '../lib/utils';
import { QueuePlace } from '../runs/QueuePlace';

export function GateRunPage() {
  const id = Number(useParams().id);
  const gate = useGate(id);
  const run = useRun(gate.data?.run_id);
  const queryClient = useQueryClient();
  const progress = useRunEvents(gate.data?.verdict === null ? gate.data.run_id : null, () => {
    void queryClient.invalidateQueries({ queryKey: keys.gate(id) });
    if (gate.data?.run_id) void queryClient.invalidateQueries({ queryKey: keys.run(gate.data.run_id) });
  });

  if (gate.error) {
    return (
      <Page>
        <ErrorState error={gate.error} />
      </Page>
    );
  }
  if (gate.isPending) return <Spinner />;

  return (
    <Page>
      <GateHeader gate={gate.data} />
      <div className="space-y-6">
        <VerdictBanner gate={gate.data} />
        {gate.data.summary && (
          <Card>
            <CardHeader title="Checks" actions={<p className="text-xs text-ink-muted">A point estimate alone never passes: the 95% lower bound must clear the threshold.</p>} />
            <CheckTable summary={gate.data.summary} />
          </Card>
        )}
        <UsageCard latency={gate.data.summary?.latency} usage={gate.data.usage} />
        {gate.data.changes && <InputChanges changes={gate.data.changes} />}
        {gate.data.resolved && <ResolvedInputs resolved={gate.data.resolved} />}
        <NodeTable run={run.data} live={progress.nodes} lost={progress.lost} />
      </div>
    </Page>
  );
}

function GateHeader({ gate }: { gate: GateRun }) {
  const access = useAccess();
  const start = useStartGate();
  const navigate = useNavigate();
  const toast = useToast();
  const [project, rest] = gate.version.split('/');
  const [agent, number] = rest.split('@v');

  const rerun = () =>
    start.mutate(
      { project, agent, number: Number(number), suite: suiteName(gate.suite), force: true },
      {
        onSuccess: (next) => navigate(`/gates/${next.id}`),
        onError: (error) => toast(error.message, 'error'),
      },
    );

  return (
    <header className="mb-6">
      <nav className="mb-2 text-xs text-ink-muted">
        <Link to="/gates" className="hover:text-ink">
          Gate runs
        </Link>{' '}
        / #{gate.id}
      </nav>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            <Link to={`/agents/${project}/${agent}?v=${number}`} className="hover:text-primary-300">
              <Mono className="text-2xl">{gate.version}</Mono>
            </Link>
            {gate.baseline && (
              <span className="text-ink-muted">
                {' '}
                vs <Mono className="text-2xl">{gate.baseline}</Mono>
              </span>
            )}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Suite{' '}
            <Link to={`/suites?name=${suiteName(gate.suite)}`} className="text-ink-soft hover:text-primary-300">
              {gate.suite}
            </Link>{' '}
            · hash <Mono>{gate.suite_hash.slice(0, 12)}</Mono> · started {formatDate(gate.created_at)} by {gate.created_by ?? 'schedule'} · trigger <Mono>{gate.trigger}</Mono>
          </p>
        </div>
        <div className="flex gap-2">
          {gate.run_id && (
            <Link to={`/studio?run=${gate.run_id}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-raised">
              <Workflow aria-hidden className="size-4" /> Open in Studio
            </Link>
          )}
          <Button onClick={() => new GateReport(gate).download()} disabled={gate.verdict === null}>
            <Download aria-hidden className="size-4" /> Report.md
          </Button>
          {access?.canIn('gate.run', access.teamOf(project), project) && (
            <Button onClick={rerun} busy={start.isPending} disabled={gate.verdict === null}>
              <RotateCw aria-hidden className="size-4" /> Re-run
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

function VerdictBanner({ gate }: { gate: GateRun }) {
  const failed = gate.summary?.checks.filter((check) => check.verdict !== 'PASS') ?? [];
  const total = gate.summary?.checks.length ?? 0;
  const text =
    gate.verdict === null
      ? 'The gate runs. The page follows its nodes and shows the checks when it ends.'
      : gate.verdict === 'PASS'
        ? `All ${total} checks passed. The version can go to production.`
        : gate.verdict === 'ERROR'
          ? 'The run stopped with an error before the gate node. Look at the failed node below.'
          : `${failed.length} of ${total} checks did not pass: ${failed.map((check) => metricLabel(check.name)).join(', ')}. Promotion to production is blocked.`;
  return (
    <div
      className={cn(
        'flex items-center gap-4 rounded-xl border p-4',
        gate.verdict === 'PASS' ? 'border-pass/30 bg-pass-bg/40' : gate.verdict === null ? 'border-run/30 bg-run-bg/40' : 'border-fail/30 bg-fail-bg/40',
      )}
    >
      <VerdictBadge verdict={gate.verdict} />
      <p className="text-sm text-ink-soft">
        {text}
        {gate.reused && ' This result was reused: the version and the suite did not change.'}
      </p>
      {gate.verdict === null && <QueuePlace runId={gate.run_id} />}
    </div>
  );
}

const NODE_STATUS: Record<string, string> = {
  succeeded: 'text-pass',
  failed: 'text-fail',
  running: 'text-run',
  skipped: 'text-ink-muted',
  pending: 'text-ink-muted',
};

function NodeTable({ run, live, lost }: { run: Run | undefined; live: Record<string, string>; lost: boolean }) {
  if (!run) return null;
  return (
    <Card>
      <CardHeader title={`Workflow nodes (${run.nodes.length})`} actions={lost && <p className="text-xs text-warn">Live updates stopped. Reload the page.</p>} />
      <Table>
        <thead>
          <tr>
            <Th>Node</Th>
            <Th>Type</Th>
            <Th>Status</Th>
            <Th>Duration</Th>
            <Th>Error</Th>
          </tr>
        </thead>
        <tbody>
          {run.nodes.map((node) => {
            const status = live[node.node_id] ?? node.status;
            return (
              <tr key={node.node_id}>
                <Td>
                  <Mono>{node.node_id}</Mono>
                </Td>
                <Td className="text-xs">{node.node_type}</Td>
                <Td className={cn('text-xs font-medium', NODE_STATUS[status])}>{status}</Td>
                <Td>{node.duration_s === null || node.duration_s === undefined ? '–' : <Mono>{formatSeconds(node.duration_s)}</Mono>}</Td>
                <Td className="max-w-md text-xs text-fail">{node.error_message}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
