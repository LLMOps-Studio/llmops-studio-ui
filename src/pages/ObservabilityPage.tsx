import { useObservability } from '../api/queries';
import type { LatencyRow } from '../api/types';
import { Kpi } from '../components/release';
import { Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Term, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatSeconds } from '../lib/format';

function seconds(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  // Gateway overhead is a few milliseconds.
  return value < 0.1 ? `${(value * 1000).toFixed(1)} ms` : formatSeconds(value);
}

export function ObservabilityPage() {
  const report = useObservability();
  return (
    <Page>
      <PageHeader
        title="Observability"
        description="Live numbers from the gateway, per key and model. Latency is shown as percentiles with n; means are not shown."
      />
      {report.error ? (
        <ErrorState error={report.error} />
      ) : report.isPending ? (
        <Spinner />
      ) : !report.data.reachable || !report.data.totals ? (
        <Card>
          <EmptyState title="The gateway does not answer.">Start the platform with make up. Numbers appear after the first model call.</EmptyState>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi
              label="Gateway p50 / p95"
              value={`${seconds(report.data.totals.p50_s)} / ${seconds(report.data.totals.p95_s)}`}
              hint={`n = ${report.data.totals.n.toLocaleString()} · ${report.data.window}`}
              help="p95"
            />
            <Kpi label="Gateway overhead p95" value={seconds(report.data.totals.overhead_p95_s)} hint="time spent in the gateway itself" help="overhead" />
            <Kpi label="Rejected" value={report.data.totals.rejected} hint={report.data.rejections.map((item) => `${item.count} ${item.reason} (${item.key})`).join(', ') || 'none'} />
            <Kpi label="Queue wait p95" value={seconds(report.data.totals.queue_wait_p95_s)} hint={`${report.data.runs.running} runs running · ${report.data.runs.waiting} waiting`} />
          </div>
          <Card>
            <CardHeader title="Latency by key and model" />
            {report.data.rows.length === 0 ? (
              <EmptyState title="No model calls yet.">Run a gate or a lab: each call through the gateway is counted here.</EmptyState>
            ) : (
              <LatencyTable rows={report.data.rows} />
            )}
          </Card>
        </div>
      )}
    </Page>
  );
}

function LatencyTable({ rows }: { rows: LatencyRow[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Key</Th>
          <Th>Model</Th>
          <Th>
            <Term name="n">n</Term>
          </Th>
          <Th>p50</Th>
          <Th>
            <Term name="p95">p95</Term>
          </Th>
          <Th>p99</Th>
          <Th>
            <Term name="ttft">TTFT p95</Term>
          </Th>
          <Th>Tokens</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={`${row.key}-${row.model}`}>
            <Td>
              <Mono>{row.key || '—'}</Mono>
            </Td>
            <Td>
              <Mono>{row.model}</Mono>
            </Td>
            <Td>{row.n.toLocaleString()}</Td>
            <Td>{seconds(row.p50_s)}</Td>
            <Td>{seconds(row.p95_s)}</Td>
            <Td>{seconds(row.p99_s)}</Td>
            <Td>{seconds(row.ttft_p95_s)}</Td>
            <Td>{row.tokens.toLocaleString()}</Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
