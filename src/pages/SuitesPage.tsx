import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAgents, useSuite, useSuites } from '../api/queries';
import type { SuiteDetail } from '../api/types';
import { metricLabel, thresholdRule } from '../components/release';
import { Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, Segmented, Spinner } from '../components/ui';
import { CHECKS } from '../gates/checks';
import { OrderDemo } from '../gates/OrderDemo';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { t } from '../i18n';

/** The gate catalog: the order of a gate, the checks of each suite and how to add one. */
export function SuitesPage() {
  const [params, setParams] = useSearchParams();
  const suites = useSuites();
  const name = params.get('name') ?? suites.data?.[0] ?? null;
  const detail = useSuite(name);
  return (
    <Page>
      <PageHeader
        title={t('Suites')}
        description={t('A suite is the list of checks that a gate runs. The type of the agent chooses it.')}
        actions={
          suites.data && suites.data.length > 0 && name ? (
            <Segmented label={t('Suite')} value={name} onChange={(value) => setParams({ name: value })} options={suites.data.map((item) => ({ value: item, label: item }))} />
          ) : undefined
        }
      />
      {suites.error ? (
        <ErrorState error={suites.error} />
      ) : suites.isPending ? (
        <Spinner />
      ) : suites.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No suites.')}>{t('Add a suite file to the suites folder of studio-core.')}</EmptyState>
        </Card>
      ) : detail.error ? (
        <ErrorState error={detail.error} />
      ) : detail.data ? (
        <SuiteView key={detail.data.name} detail={detail.data} />
      ) : (
        <Spinner />
      )}
    </Page>
  );
}

function SuiteView({ detail }: { detail: SuiteDetail }) {
  const { suite } = detail;
  const agents = (useAgents().data ?? []).filter((agent) => agent.type === suite.name);
  const checks = Object.entries(suite.checks).filter(([, value]) => value !== null && value !== undefined);
  const [picked, setPicked] = useState<string | null>(checks[0]?.[0] ?? null);
  return (
    <>
      <OrderDemo
        what={[
          t('Questions with known answers, from {0}.', suite.dataset.path),
          suite.reruns > 1 ? t('The version answers each row {0} times. The live version too, to compare.', suite.reruns) : t('The new version answers each row. The live version too, to compare.'),
          t('{0} checks read the same answers. No check waits for another.', checks.length),
          t('All checks pass: PASS. One fails: FAIL. Fewer than {0} rows: NOT ENOUGH DATA.', suite.min_n.rate),
        ]}
      />
      <Card>
        <CardHeader title={t('Checks')} actions={<Mono className="text-xs text-ink-muted">{`${suite.name}@${suite.version} · ${detail.suite_hash.slice(0, 12)}`}</Mono>} />
        {suite.description && <p className="px-5 pb-2 text-[13px] text-ink-muted">{suite.description}</p>}
        <ul aria-label={t('Checks')} className="flex flex-col gap-2 px-5 pt-1 pb-5">
          {checks.map(([key, value]) => (
            <CheckRow key={key} name={key} rule={thresholdRule(value as Record<string, unknown>)} open={picked === key} onToggle={() => setPicked(picked === key ? null : key)} />
          ))}
        </ul>
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('What it uses')} />
          <dl className="grid gap-x-6 gap-y-3 px-5 pb-5 text-sm sm:grid-cols-2">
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
            <Item label={t('Agents that use it')}>
              {agents.length === 0
                ? t('none in this project')
                : agents.slice(0, 8).map((agent) => (
                    <Link key={`${agent.project}/${agent.slug}`} to={`/agents/${agent.project}/${agent.slug}?tab=settings`} className="mr-2 text-link hover:underline">
                      {agent.slug}
                    </Link>
                  ))}
              {agents.length > 8 && t('and {0} more', agents.length - 8)}
            </Item>
          </dl>
        </Card>
        <Card>
          <CardHeader title={t('Make it fit your agent')} />
          <ul className="flex flex-col gap-3.5 px-5 pb-5 text-[13px] leading-normal text-ink-soft">
            <li>
              <b className="block text-sm text-strong">{t('One agent: stricter limits or other rows')}</b>
              {t('Open the agent, then Settings. Nothing changes for the other agents.')}
            </li>
            <li>
              <b className="block text-sm text-strong">{t('A new suite')}</b>
              {t('Copy a YAML file of the suites folder of the studio, change its name and its checks, and send it as a pull request. An agent can then use it in Settings.')}
            </li>
            <li>
              <b className="block text-sm text-strong">{t('A change of a suite')}</b>
              {t('Earlier results stay, but they are old: the next gate runs again with the new checks.')}
            </li>
          </ul>
        </Card>
      </div>
      {suite.json_schema && (
        <Card>
          <CardHeader title={t('JSON Schema of the output')} />
          <pre className="overflow-x-auto px-5 pb-5 font-mono text-xs text-ink-soft">{JSON.stringify(suite.json_schema, null, 2)}</pre>
        </Card>
      )}
    </>
  );
}

function CheckRow({ name, rule, open, onToggle }: { name: string; rule: string; open: boolean; onToggle: () => void }) {
  const info = CHECKS[name];
  return (
    <li className={cn('rounded-xl border bg-well transition-colors', open ? 'border-primary-500/60' : 'border-line')}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left">
        <span className="flex min-w-48 flex-1 flex-col gap-0.5">
          <span className="text-sm font-semibold text-strong">{metricLabel(name)}</span>
          {info && <span className="text-xs text-ink-muted">{info.ask}</span>}
        </span>
        <span className="text-[13px] text-ink">{rule}</span>
        <ChevronDown aria-hidden className={cn('size-4 text-ink-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && info && (
        <dl className="eb-pop grid gap-3 border-t border-line px-4 py-3 text-[13px] sm:grid-cols-2">
          <Item label={t('It needs')}>{info.needs}</Item>
          <Item label={t('It fails when')}>{info.fails}</Item>
        </dl>
      )}
    </li>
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
