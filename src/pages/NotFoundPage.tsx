import { Link } from 'react-router';
import { Page } from '../layout/AppShell';
import { EmptyState } from '../components/ui';
import { HOME_PATH } from '../layout/navigation';

export function NotFoundPage() {
  return (
    <Page>
      <EmptyState title="This page does not exist.">
        <Link to={HOME_PATH}>Go to the agents</Link>
      </EmptyState>
    </Page>
  );
}
