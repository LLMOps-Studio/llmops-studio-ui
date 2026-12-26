import { useEffect } from 'react';
import { Link, useRouteError } from 'react-router';
import { Button, BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, CardHeader } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { Page } from '../layout/AppShell';

/** In the place of a page that broke, or that a new release replaced. The menu stays. */
export function BrokenPage() {
  const error = useRouteError();
  useEffect(() => console.error(error), [error]);
  return (
    <Page>
      <Card>
        <CardHeader title={t('This page did not open')} />
        <div role="alert" className="flex flex-col gap-4 px-[18px] pb-[18px] text-sm text-ink">
          <p>{t('Reload it. After an update of Evenbeam this is enough. Saved work is not lost.')}</p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="primary" onClick={() => window.location.reload()}>
              {t('Reload the page')}
            </Button>
            <Link to="/fleet" reloadDocument className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
              {t('Go to Fleet')}
            </Link>
          </div>
        </div>
      </Card>
    </Page>
  );
}
