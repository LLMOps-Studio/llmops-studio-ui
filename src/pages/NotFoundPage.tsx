import { Link } from 'react-router';
import { Page } from '../layout/AppShell';
import { EmptyState } from '../components/ui';
import { HOME_PATH } from '../layout/navigation';
import { t } from '../i18n';

export function NotFoundPage() {
  return (
    <Page>
      <EmptyState title={t('This page does not exist.')}>
        <Link to={HOME_PATH}>{t('Go to the agents')}</Link>
      </EmptyState>
    </Page>
  );
}
