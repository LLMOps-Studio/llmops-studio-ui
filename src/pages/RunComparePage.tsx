import { Link, useSearchParams } from 'react-router';
import { useRunComparison } from '../api/queries';
import type { RunSummary } from '../api/types';
import { Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatSeconds } from '../lib/format';
import { CompareTable } from '../runs/CompareTable';

function label(run: RunSummary, side: string): string {
  return `${side} · ${run.workflow_version ?? run.workflow_name}`;
}

function show(value: unknown): string {
  return value === undefined || value === null ? '—' : typeof value === 'string' ? value : JSON.stringify(value);
}

export function RunComparePage() {
  const [params] = useSearchParams();
  const a = params.get('a') ?? '';
  const b = params.get('b') ?? '';
  const comparison = useRunComparison(a, b);

  return (
    <Page>
      <PageHeader title="Compare runs" description="Settings that differ, then the results of the nodes with the same id. A run is A, the other is B." />
      {!a || !b ? (
        <Card>
          <EmptyState title="Choose two runs on the Runs page.">
            <Link to="/runs" className="text-primary-300">
              Open Runs
            </Link>
          </EmptyState>
        </Card>
      ) : comparison.error ? (
        <ErrorState error={comparison.error} />
      ) : comparison.isPending ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {([comparison.data.a, comparison.data.b] as RunSummary[]).map((run, index) => (
              <Card key={run.id} className="p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{index === 0 ? 'A' : 'B'}</p>
                <Link to={`/studio?run=${run.id}`} className="mt-1 block font-mono text-ink hover:text-primary-300">
                  {run.workflow_version ?? run.workflow_name}
                </Link>
                <p className="mt-1 text-xs text-ink-muted">
                  Run <Mono>{run.id.slice(0, 8)}</Mono> · {run.status}
                  {comparison.data.duration_s[index] !== null && ` · ${formatSeconds(comparison.data.duration_s[index] as number)}`}
                </p>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader title={`Settings that differ (${comparison.data.settings.length})`} />
            {comparison.data.settings.length === 0 ? (
              <EmptyState title="The nodes have the same settings." />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Node</Th>
                    <Th>Setting</Th>
                    <Th>A</Th>
                    <Th>B</Th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.data.settings.map((diff) => (
                    <tr key={`${diff.node_id}/${diff.field}`}>
                      <Td>
                        <Mono>{diff.node_id}</Mono>
                      </Td>
                      <Td>{diff.field}</Td>
                      <Td className="max-w-xs truncate font-mono text-xs" title={show(diff.a)}>
                        {show(diff.a)}
                      </Td>
                      <Td className="max-w-xs truncate font-mono text-xs" title={show(diff.b)}>
                        {show(diff.b)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            {(comparison.data.only_a.length > 0 || comparison.data.only_b.length > 0) && (
              <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">
                {comparison.data.only_a.length > 0 && `Only in A: ${comparison.data.only_a.join(', ')}. `}
                {comparison.data.only_b.length > 0 && `Only in B: ${comparison.data.only_b.join(', ')}.`}
              </p>
            )}
          </Card>
          <Card>
            <CardHeader title="Results" />
            {comparison.data.metrics.length === 0 ? (
              <EmptyState title="The runs have no numbers to compare." />
            ) : (
              <CompareTable metrics={comparison.data.metrics} labelA={label(comparison.data.a, 'A')} labelB={label(comparison.data.b, 'B')} />
            )}
          </Card>
        </div>
      )}
    </Page>
  );
}
