import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAgents, useSuite, useSuites } from '../api/queries';
import type { SuiteDetail } from '../api/types';
import { metricLabel, thresholdRule } from '../components/release';
import { Card, CardHeader, Chips, EmptyState, ErrorState, Mono, PageHeader, Spinner, StateChip } from '../components/ui';
import { CheckPicture } from '../gates/CheckPicture';
import { CHECKS } from '../gates/checks';
import { OrderDemo } from '../gates/OrderDemo';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { t } from '../i18n';

/** The gate catalog: the order of a gate, the checks of each suite and how to add one (canvas: Suites). */
export function SuitesPage() {
  const [params, setParams] = useSearchParams();
  const suites = useSuites();
  const name = params.get('name') ?? suites.data?.[0] ?? null;
  const detail = useSuite(name);
  return (
    <Page>
      <PageHeader
        crumb={`${t('Data')} / ${t('Suites')}`}
        title={t('Gate catalog')}
        description={t('A suite is the list of checks that a gate runs. The type of the agent chooses it.')}
        actions={
          suites.data && suites.data.length > 0 && name ? (
            <Chips label={t('Suite')} value={name} onChange={(value) => setParams({ name: value })} options={suites.data.map((item) => ({ value: item, label: item }))} />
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
  const checks = Object.entries(suite.checks).filter(([, value]) => value !== null && value !== undefined) as [string, Record<string, unknown>][];
  const [picked, setPicked] = useState<string | undefined>((checks.find(([key]) => key === 'match') ?? checks[0])?.[0]);
  const chosen = checks.find(([key]) => key === picked);
  return (
    <>
      <OrderDemo
        bar={(play) => (
          <section aria-label={t('Suite')} className="flex min-h-[62px] flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-surface px-5 py-3 text-[13px]">
            <Mono className="text-strong" title={detail.suite_hash}>{`${suite.name}@${suite.version}`}</Mono>
            <StateChip tone="none">{t('BUILT IN')}</StateChip>
            <span className="min-w-40 flex-1 text-ink-soft">
              {agents.length > 0 ? t('runs for every {0} agent, for example {1}', suite.name, agents[0].slug) : t('runs for every {0} agent', suite.name)}
            </span>
            {play}
          </section>
        )}
        what={[
          t('Questions with known answers, from {0}.', suite.dataset.path),
          suite.reruns > 1 ? t('The version answers each row {0} times. The live version too, to compare.', suite.reruns) : t('The new version answers each row. The live version too, to compare.'),
          t('{0} checks read the same answers. No check waits for another.', checks.length),
          t('All checks pass: PASS. One fails: FAIL. Fewer than {0} rows: NOT ENOUGH DATA.', suite.min_n.rate),
        ]}
      />
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card className="overflow-hidden">
            <CardHeader title={t('Step 3: the checks')} note={t('the order in this list does not matter')} />
            <ul aria-label={t('Checks')}>
              {checks.map(([key, value]) => (
                <li key={key} className="border-t border-line">
                  <button
                    type="button"
                    aria-pressed={key === picked}
                    onClick={() => setPicked(key)}
                    className={cn('flex min-h-[55px] w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-[18px] py-2 text-left hover:bg-raised/45', key === picked && 'bg-amber-soft/45')}
                  >
                    <span aria-hidden className={cn('size-[9px] shrink-0 rounded-full', key === picked ? 'bg-primary-500' : 'bg-line-strong')} />
                    <span className="flex min-w-48 flex-1 flex-col gap-px">
                      <span className="text-sm font-semibold text-strong">{metricLabel(key)}</span>
                      {CHECKS[key] && <span className="text-[13px] text-ink-muted">{CHECKS[key].ask}</span>}
                    </span>
                    <span className="font-mono text-xs text-link">{thresholdRule(value)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title={t('How you add your own')} />
            <ol className="grid gap-4 px-[18px] pb-[18px] sm:grid-cols-2 xl:grid-cols-4">
              {[
                [t('Copy'), t('a YAML file of the suites folder of the studio')],
                [t('Change'), t('its name, its checks and their limits')],
                [t('Send'), t('it as a pull request, so that others read it')],
                [t('Choose'), t('it in the Settings of the agent')],
              ].map(([title, text], index) => (
                <li key={title} className="flex gap-2.5">
                  <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold', index === 0 ? 'bg-primary-500 text-[#1e1b4b]' : 'bg-raised text-strong')}>{index + 1}</span>
                  <span className="text-[13px] leading-snug text-ink-muted">
                    <b className="block text-sm text-strong">{title}</b>
                    {text}
                  </span>
                </li>
              ))}
            </ol>
            <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">
              {t('Only stricter limits or other rows for one agent? Open the agent, then Settings. After a change of a suite, the next gate runs again with the new checks.')}
            </p>
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-3.5">
          {chosen && <CheckDetail key={chosen[0]} name={chosen[0]} threshold={chosen[1]} />}
          <Card>
            <CardHeader title={t('What it uses')} />
            <dl className="grid grid-cols-[104px_1fr] gap-x-4 gap-y-2 border-t border-line px-[18px] py-3.5 text-[13px]">
              <Item label={t('Dataset')}>
                <Mono className="break-all">{suite.dataset.path}</Mono>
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
        </div>
      </div>
      {suite.json_schema && (
        <Card>
          <CardHeader title={t('JSON Schema of the output')} />
          <pre className="overflow-x-auto border-t border-line px-[18px] py-3.5 font-mono text-xs text-ink-soft">{JSON.stringify(suite.json_schema, null, 2)}</pre>
        </Card>
      )}
    </>
  );
}

/** One check: an example of what it looks at, what it reads, when it passes and fails. */
function CheckDetail({ name, threshold }: { name: string; threshold: Record<string, unknown> }) {
  const info = CHECKS[name];
  return (
    <Card className="eb-enter flex flex-col gap-4 p-5" aria-label={metricLabel(name)}>
      <div>
        <h2 className="text-base font-semibold text-strong">{metricLabel(name)}</h2>
        {info && <p className="text-sm text-ink-soft">{info.ask}</p>}
      </div>
      <CheckPicture name={name} limit={typeof threshold.min_ci_lower === 'number' ? threshold.min_ci_lower : undefined} />
      <dl className="grid grid-cols-[72px_1fr] gap-x-4 gap-y-2 text-[13px]">
        {info && <Item label={t('Reads')}>{info.needs}</Item>}
        <Item label={t('Passes')}>
          <span className="font-mono text-xs text-link">{thresholdRule(threshold)}</span>
        </Item>
        {info && <Item label={t('Fails')}>{info.fails}</Item>}
      </dl>
    </Card>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </>
  );
}
