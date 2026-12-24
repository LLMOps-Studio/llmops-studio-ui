import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/client';
import { keys } from '../api/queries';
import type { AuditEntry } from '../api/types';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, SearchBox, Spinner, Table, Td, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { OperateTabs } from '../layout/AreaTabs';
import { formatDate } from '../lib/format';
import { t } from '../i18n';

const PAGE_SIZE = 50;

export function AuditPage() {
  const [action, setAction] = useState('');
  // The ids that start each page we saw: the API pages with "older than this id".
  const [cursors, setCursors] = useState<(number | undefined)[]>([undefined]);
  const before = cursors[cursors.length - 1];
  const entries = useQuery({
    queryKey: keys.audit(action, before),
    queryFn: async (): Promise<AuditEntry[]> =>
      (await api.GET('/api/v1/audit', { params: { query: { limit: PAGE_SIZE + 1, action: action || undefined, before } } })).data ?? [],
    placeholderData: keepPreviousData,
  });
  const shown = entries.data?.slice(0, PAGE_SIZE) ?? [];
  const more = (entries.data?.length ?? 0) > PAGE_SIZE;
  const page = cursors.length;

  return (
    <Page>
      <PageHeader crumb={t('Operate')} title={t('Audit log')} />
      <OperateTabs />
      <Card className="overflow-hidden">
        <CardHeader
          title={t('Newest first')}
          actions={
            <SearchBox
              label={t('Action')}
              value={action}
              onChange={(value) => {
                setAction(value.trim());
                setCursors([undefined]);
              }}
            />
          }
        />
        {entries.error ? (
          <div className="p-4">
            <ErrorState error={entries.error} />
          </div>
        ) : entries.isPending ? (
          <Spinner />
        ) : shown.length === 0 ? (
          <EmptyState title={t('No entries.')} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>{t('Time')}</Th>
                <Th>{t('Who')}</Th>
                <Th>{t('Action')}</Th>
                <Th>{t('Target')}</Th>
                <Th>{t('Reason')}</Th>
              </tr>
            </thead>
            <tbody>
              {shown.map((entry) => (
                <tr key={entry.id}>
                  <Td className="whitespace-nowrap">{formatDate(entry.at)}</Td>
                  <Td>{entry.actor ?? t('system')}</Td>
                  <Td>
                    <Mono>{entry.action}</Mono>
                  </Td>
                  <Td>
                    <Mono>{entry.target}</Mono>
                  </Td>
                  <Td>{entry.reason || <span className="text-ink-muted">{t('none')}</span>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {(page > 1 || more) && (
          <nav aria-label={t('Audit pages')} className="flex items-center justify-end gap-3 border-t border-line px-5 py-3 text-sm text-ink-muted">
            <span>
              {t('Page')} {page} {t('· entries')} {(page - 1) * PAGE_SIZE + 1}–{(page - 1) * PAGE_SIZE + shown.length}
            </span>
            <Button size="sm" disabled={page === 1} onClick={() => setCursors(cursors.slice(0, -1))}>
              {t('Newer')}
            </Button>
            <Button size="sm" disabled={!more || entries.isPlaceholderData} onClick={() => setCursors([...cursors, shown[shown.length - 1].id])}>
              {t('Older')}
            </Button>
          </nav>
        )}
      </Card>
    </Page>
  );
}
