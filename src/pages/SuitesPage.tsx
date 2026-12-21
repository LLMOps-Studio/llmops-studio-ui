import { useSearchParams } from 'react-router';
import { useSuite, useSuites } from '../api/queries';
import type { SuiteDetail } from '../api/types';
import { metricLabel, thresholdRule } from '../components/release';
import { Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { t } from '../i18n';

export function SuitesPage() {
  const [params, setParams] = useSearchParams();
  const suites = useSuites();
  const name = params.get('name') ?? suites.data?.[0] ?? null;
  const detail = useSuite(name);

  return (
    <Page>
      <PageHeader
        title={t('Suites')}
        description={t('Gate suites are YAML files in the studio repository. A change of a suite or of its dataset makes earlier gate results stale.')}
      />
      {suites.error ? (
        <ErrorState error={suites.error} />
      ) : suites.isPending ? (
        <Spinner />
      ) : suites.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No suites.')}>{t('Add a suite file to the suites folder of studio-core.')}</EmptyState>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
          <Card className="h-fit">
            <ul className="divide-y divide-line">
              {suites.data.map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() => setParams({ name: item })}
                    aria-current={item === name || undefined}
                    className={cn('w-full px-4 py-3 text-left text-sm hover:bg-raised/50', item === name && 'bg-raised text-ink')}
                  >
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          {detail.error ? <ErrorState error={detail.error} /> : detail.data ? <SuiteView detail={detail.data} /> : <Spinner />}
        </div>
      )}
    </Page>
  );
}

function SuiteView({ detail }: { detail: SuiteDetail }) {
  const { suite } = detail;
  const checks = Object.entries(suite.checks).filter(([, value]) => value !== null && value !== undefined);
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={`${suite.name} v${suite.version}`} actions={<Mono className="text-xs text-ink-muted">{detail.suite_hash.slice(0, 12)}</Mono>} />
        <dl className="grid gap-x-6 gap-y-3 p-4 text-sm sm:grid-cols-2">
          <Item label={t('Description')}>{suite.description || t('none')}</Item>
          <Item label={t('Dataset')}>
            <Mono>{suite.dataset.path}</Mono>
            {suite.dataset.expected_field && <> {t('· expected field')} <Mono>{suite.dataset.expected_field}</Mono></>}
          </Item>
          <Item label={t('Scorer')}>{suite.scorer ? <Mono>{suite.scorer.name}{suite.scorer.field ? `(${suite.scorer.field})` : ''}</Mono> : t('none')}</Item>
          <Item label={t('Reruns for determinism')}>{suite.reruns}</Item>
          <Item label={t('Minimum samples')}>
            {t('rate')} {suite.min_n.rate} {t('· paired')} {suite.min_n.paired} {t('· latency')} {suite.min_n.latency}
          </Item>
          <Item label={t('Concurrency')}>{suite.concurrency}</Item>
        </dl>
      </Card>
      <Card>
        <CardHeader title={t('Checks')} />
        <Table>
          <thead>
            <tr>
              <Th>{t('Check')}</Th>
              <Th>{t('Threshold')}</Th>
            </tr>
          </thead>
          <tbody>
            {checks.map(([key, value]) => (
              <tr key={key}>
                <Td className="text-ink">{metricLabel(key)}</Td>
                <Td>{thresholdRule(value as Record<string, unknown>)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {suite.json_schema && (
        <Card>
          <CardHeader title={t('JSON Schema of the output')} />
          <pre className="overflow-x-auto p-4 font-mono text-xs text-ink-soft">{JSON.stringify(suite.json_schema, null, 2)}</pre>
        </Card>
      )}
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-ink-soft">{children}</dd>
    </div>
  );
}
