import { Link, useSearchParams } from 'react-router';
import { useGateComparison } from '../api/queries';
import type { GateRun } from '../api/types';
import { Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th, VerdictBadge } from '../components/ui';
import { Page } from '../layout/AppShell';
import { CompareTable } from '../runs/CompareTable';
import { t } from '../i18n';

function show(value: unknown): string {
  return value === undefined || value === null ? '—' : typeof value === 'string' ? value : JSON.stringify(value);
}

function GateCard({ gate, side }: { gate: GateRun; side: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{side}</p>
      <Link to={`/gates/${gate.id}`} className="mt-1 block font-mono text-ink hover:text-link">
        {gate.version}
      </Link>
      <p className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
        {t('Gate #')}{gate.id} · {gate.suite} {t('· vs')} {gate.baseline ?? t('none')} <VerdictBadge verdict={gate.verdict} />
      </p>
    </Card>
  );
}

export function GateComparePage() {
  const [params] = useSearchParams();
  const a = Number(params.get('a') ?? 0);
  const b = Number(params.get('b') ?? 0);
  const comparison = useGateComparison(a, b);

  return (
    <Page>
      <PageHeader
        title={t('Compare gates')}
        description={t('The version specs that differ, then the results of the two gate runs. A is the first gate, B the second.')}
      />
      {!a || !b ? (
        <Card>
          <EmptyState title={t('Choose two versions on the page of an agent.')}>
            <Link to="/agents" className="text-link">
              {t('Open Agents')}
            </Link>
          </EmptyState>
        </Card>
      ) : comparison.error ? (
        <ErrorState error={comparison.error} />
      ) : comparison.isPending ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          {comparison.data.warning && (
            <p role="alert" className="rounded-lg bg-fail-bg px-4 py-2 text-sm text-fail">
              {comparison.data.warning}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <GateCard gate={comparison.data.a} side="A" />
            <GateCard gate={comparison.data.b} side="B" />
          </div>
          <Card>
            <CardHeader title={t('Spec fields that differ ({0})', comparison.data.spec.length)} />
            {comparison.data.spec.length === 0 ? (
              <EmptyState title={t('The versions have the same spec.')} />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>{t('Field')}</Th>
                    <Th>A</Th>
                    <Th>B</Th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.data.spec.map((diff) => (
                    <tr key={diff.field}>
                      <Td>
                        <Mono>{diff.field}</Mono>
                      </Td>
                      <Td className="max-w-sm truncate font-mono text-xs" title={show(diff.a)}>
                        {show(diff.a)}
                      </Td>
                      <Td className="max-w-sm truncate font-mono text-xs" title={show(diff.b)}>
                        {show(diff.b)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
          <Card>
            <CardHeader title={t('Results')} />
            {comparison.data.metrics.length === 0 ? (
              <EmptyState title={t('The gates have no numbers to compare.')} />
            ) : (
              <CompareTable metrics={comparison.data.metrics} labelA={`A · ${comparison.data.a.version}`} labelB={`B · ${comparison.data.b.version}`} />
            )}
          </Card>
        </div>
      )}
    </Page>
  );
}
