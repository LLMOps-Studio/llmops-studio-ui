import { PageHeader } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { OperateTabs } from '../layout/AreaTabs';
import { NightlyChecks } from './NightlyChecks';

/** The nightly checks of the live versions (canvas: Operate). */
export function ChecksPage() {
  return (
    <Page>
      <PageHeader crumb={t('Operate')} title={t('Nightly checks')} />
      <OperateTabs />
      <NightlyChecks />
    </Page>
  );
}
