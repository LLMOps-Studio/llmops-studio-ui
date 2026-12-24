import { CheckCircle2, CircleHelp, ServerCrash, TriangleAlert, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useFleet } from '../api/queries';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, EmptyState, ErrorState, PageHeader, Pager, Spinner } from '../components/ui';
import type { InboxItem } from '../inbox/Inbox';
import { useInbox } from '../inbox/useInbox';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { useSelectedProject } from '../projects/ProjectContext';
import { t } from '../i18n';

const PAGE = 25;
const ICONS: Record<InboxItem['kind'], { icon: typeof UserCheck; colour: string }> = {
  system: { icon: ServerCrash, colour: 'text-fail' },
  fails: { icon: TriangleAlert, colour: 'text-fail' },
  approve: { icon: UserCheck, colour: 'text-link' },
  unchecked: { icon: CircleHelp, colour: 'text-ink-muted' },
};

/** What waits for the user in the selected project. */
export function InboxPage() {
  const fleet = useFleet();
  const items = useInbox();
  const project = useSelectedProject();
  const [offset, setOffset] = useState(0);
  return (
    <Page>
      <PageHeader title={t('Inbox')} description={project ? t('What waits for you in {0}. An item goes away when it is done.', project) : t('What waits for you in all projects. An item goes away when it is done.')} />
      {fleet.error && <ErrorState error={fleet.error} />}
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        !fleet.error && (
          <Card>
            <EmptyState title={t('Nothing waits for you.')}>
              <CheckCircle2 aria-hidden className="mx-auto mt-1 size-5 text-done" />
            </EmptyState>
          </Card>
        )
      ) : (
        <ul aria-label={t('Inbox')} className="flex flex-col gap-2.5">
          {items.slice(offset, offset + PAGE).map((item) => {
            const { icon: Icon, colour } = ICONS[item.kind];
            return (
              <li key={item.key}>
                <Card className="flex flex-wrap items-center gap-3.5 px-5 py-4">
                  <Icon aria-hidden className={cn('size-5 shrink-0', colour)} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-semibold text-strong">{item.title}</span>
                    <span className="text-xs text-ink-muted">{item.detail}</span>
                  </span>
                  <Link to={item.to} aria-label={`${item.action}: ${item.title}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)}>
                    {item.action}
                  </Link>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <Pager offset={offset} limit={PAGE} total={items?.length ?? 0} onChange={setOffset} />
    </Page>
  );
}
