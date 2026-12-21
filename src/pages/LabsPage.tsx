import { Link } from 'react-router';
import { useSystemStatus } from '../api/queries';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, PageHeader, StatusDot } from '../components/ui';
import { Page } from '../layout/AppShell';
import { LABS } from '../layout/navigation';
import { cn } from '../lib/utils';
import { t } from '../i18n';

/** The labs of the deployment as cards (canvas: Labs). */
export function LabsPage() {
  const { data } = useSystemStatus();
  const status = (lab: string) => data?.labs.find((item) => item.name === lab);
  return (
    <Page>
      <PageHeader title={t('Labs')} description={t('Each lab is a service of its own. Use it here, or add it to a workflow as a node.')} />
      <ul aria-label={t('Labs')} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {LABS.map((lab) => {
          const state = status(lab.lab);
          const running = !state || (state.installed && state.healthy);
          return (
            <li key={lab.lab} className="contents">
              <Card className="flex flex-col gap-3 rounded-2xl p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-amber-soft text-primary-500">
                    <lab.icon aria-hidden className="size-[22px]" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <h2 className="text-base font-semibold text-strong">{lab.label}</h2>
                    {state ? (
                      <StatusDot tone={running ? 'up' : state.installed ? 'down' : 'off'}>
                        {state.installed ? (state.healthy ? t('running') : t('not answering')) : t('stopped · profile {0}', state.profile)}
                      </StatusDot>
                    ) : (
                      <StatusDot tone="off">{t('status unknown')}</StatusDot>
                    )}
                  </div>
                </div>
                <p className="text-[13px] leading-normal text-ink">{lab.what}</p>
                <div className="flex flex-wrap gap-1.5">
                  {lab.nodes.map((node) => (
                    <span key={node} className="rounded-md bg-well px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                      {node}
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex gap-2">
                  {running ? (
                    <Link to={lab.to} className={cn(BUTTON_BASE, 'min-h-9 px-3.5 text-[13px]', BUTTON_VARIANTS.primary)} aria-label={t('Open the {0} lab', lab.label)}>
                      {t('Open')}
                    </Link>
                  ) : (
                    <span className="text-xs text-ink-muted">
                      {t('Start it with')} <code>make up STACK="… {state?.profile}"</code>.
                    </span>
                  )}
                  {running && (
                    <Link to={`/studio?add=${lab.nodes[0]}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, 'min-h-9', BUTTON_VARIANTS.secondary)}>
                      {t('Use in Studio')}
                    </Link>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
        <li className="flex flex-col justify-center gap-2.5 rounded-2xl border border-dashed border-line-strong p-5">
          <span className="text-[15px] font-semibold text-strong">{t('Your own lab')}</span>
          <span className="text-[13px] leading-normal text-ink-muted">{t('Lab Creator comes after v1.0.0: a template repository and a lab.yaml manifest.')}</span>
        </li>
      </ul>
    </Page>
  );
}
