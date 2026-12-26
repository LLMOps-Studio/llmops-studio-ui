import { Link } from 'react-router';
import { useLabPower } from '../api/platform';
import { useSystemStatus } from '../api/queries';
import type { SystemStatus } from '../api/types';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, CardHeader, Mono, PageHeader, StateBar, StateChip, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { OperateTabs } from '../layout/AreaTabs';
import { LABS } from '../layout/navigation';
import { LabPowerView } from '../operate/LabPowerTable';
import { cn } from '../lib/utils';

/** Which labs run, and how to start the others (canvas: Operate, Labs). */
export function LabStatusPage() {
  const { data } = useSystemStatus();
  const power = useLabPower(useAccess()?.canAdmin('platform.admin') ?? false);
  return (
    <Page>
      <PageHeader crumb={t('Operate')} title={t('Labs')} />
      <OperateTabs />
      {power.data ? <LabPowerView report={power.data} status={data} /> : <LabList data={data} />}
    </Page>
  );
}

/** The labs for a user who may not switch them. */
function LabList({ data }: { data: SystemStatus | undefined }) {
  const rows = LABS.map((lab) => ({ lab, state: data?.labs?.find((item) => item.name === lab.lab) }));
  const silent = rows.filter(({ state }) => state?.installed && !state.off && !state.healthy);
  const running = rows.filter(({ state }) => state?.installed && !state.off && state.healthy);
  return (
    <>
      {data &&
        (silent.length > 0 ? (
          <StateBar label={t('State')} state={t('NO ANSWER')} tone="bad" line={t('{0}: gates and workflows that use it end with an error.', silent.map(({ lab }) => lab.label).join(', '))} />
        ) : (
          <StateBar label={t('State')} state={t('{0} RUN', running.length)} tone="good" line={t('of {0} labs. A stopped lab keeps its data.', rows.length)} />
        ))}
      <Card className="overflow-hidden">
        <CardHeader title={t('Labs')} note={t('each lab is a service of its own')} />
        <Table aria-label={t('Labs')}>
          <thead>
            <tr>
              <Th>{t('Lab')}</Th>
              <Th>{t('Now')}</Th>
              <Th>{t('Nodes')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ lab, state }) => {
              const runs = !state || (state.installed && !state.off && state.healthy);
              return (
                <tr key={lab.lab}>
                  <Td>
                    <span className="block font-semibold text-strong">{lab.label}</span>
                    <span className="block text-xs text-ink-muted">{lab.what}</span>
                  </Td>
                  <Td>
                    {!state ? (
                      <StateChip tone="none">{t('UNKNOWN')}</StateChip>
                    ) : (
                      <StateChip tone={runs ? 'good' : state.installed && !state.off ? 'bad' : 'none'}>
                        {runs ? t('RUNS') : state.off ? t('OFF') : state.installed ? t('NO ANSWER') : t('STOPPED')}
                      </StateChip>
                    )}
                  </Td>
                  <Td>
                    <Mono className="text-xs text-ink-muted">{lab.nodes.join(', ')}</Mono>
                  </Td>
                  <Td>
                    {runs ? (
                      <span className="flex justify-end gap-2">
                        <Link to={`/studio?add=${lab.nodes[0]}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.ghost)}>
                          {t('Use in Studio')}
                        </Link>
                        <Link to={lab.to} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)} aria-label={t('Open the {0} lab', lab.label)}>
                          {t('Open')}
                        </Link>
                      </span>
                    ) : (
                      <span className="block text-right text-xs text-ink-muted">
                        {state?.installed ? (
                          t('An admin switches it on.')
                        ) : (
                          <>
                            {t('Start it with')} <Mono className="text-xs">{`make up STACK="… ${state?.profile}"`}</Mono>
                          </>
                        )}
                      </span>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
