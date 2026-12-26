import { useLocation } from 'react-router';
import { useAssets, usePrompts } from '../api/queries';
import { useAccess } from '../auth/session';
import { LinkTabs } from '../components/ui';
import { t } from '../i18n';
import { useInstalledLabs } from '../labs/installed';
import { LABS } from './navigation';

/** Checks, labs, providers, people and audit: what keeps Evenbeam running. */
export function OperateTabs() {
  const { pathname } = useLocation();
  const access = useAccess();
  const items = [
    { label: t('Checks'), to: '/checks', shown: true },
    { label: t('Labs'), to: '/operate/labs', shown: true },
    { label: t('Providers'), to: '/providers', shown: access?.canAdmin('platform.admin') },
    { label: t('People'), to: '/access', shown: true },
    { label: t('Settings'), to: '/settings', shown: access?.canAdmin('platform.admin') },
    { label: t('Audit'), to: '/audit', shown: access?.canAdmin('audit.read') },
  ];
  return <LinkTabs label={t('Operate pages')} items={items.filter((item) => item.shown).map(({ label, to }) => ({ label, to, active: pathname === to }))} />;
}

/** Datasets, prompts and the rows from production. */
export function DataTabs() {
  const { pathname, search } = useLocation();
  const datasets = useAssets('dataset');
  const prompts = usePrompts();
  const imports = pathname === '/datasets' && new URLSearchParams(search).get('tab') === 'imports';
  return (
    <LinkTabs
      label={t('Data pages')}
      items={[
        { label: t('Datasets'), to: '/datasets', active: pathname === '/datasets' && !imports, count: datasets.data?.length },
        { label: t('Prompts'), to: '/prompts', active: pathname === '/prompts', count: prompts.data?.length },
        { label: t('From production'), to: '/datasets?tab=imports', active: imports },
      ]}
    />
  );
}

/** The labs that this deployment runs. */
export function LabTabs({ lab }: { lab: string }) {
  const installed = useInstalledLabs();
  return <LinkTabs label={t('Labs')} items={LABS.filter((item) => installed.isInstalled(item.lab)).map((item) => ({ label: item.label, to: item.to, active: item.lab === lab }))} />;
}
