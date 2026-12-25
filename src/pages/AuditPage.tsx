import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/client';
import { keys, useUsers } from '../api/queries';
import type { AuditEntry } from '../api/types';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, SelectField, Spinner, Table, Td, TextField, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { OperateTabs } from '../layout/AreaTabs';
import { formatDate } from '../lib/format';
import { t } from '../i18n';

const PAGE_SIZE = 50;
const NO_FILTER = { action: '', actor: '', from: '', to: '' };

/** The start of a day on this computer, or of a day after it; '' has no start. */
function dayStart(day: string, later = 0): string | undefined {
  if (!day) return undefined;
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date + later).toISOString();
}

export function AuditPage() {
  const [filter, setFilter] = useState(NO_FILTER);
  const users = useUsers(true).data ?? [];
  // The ids that start each page we saw: the API pages with "older than this id".
  const [cursors, setCursors] = useState<(number | undefined)[]>([undefined]);
  const before = cursors[cursors.length - 1];
  const entries = useQuery({
    queryKey: keys.audit(filter, before),
    queryFn: async (): Promise<AuditEntry[]> =>
      (await api.GET('/api/v1/audit', { params: { query: { limit: PAGE_SIZE + 1, action: filter.action || undefined, actor: filter.actor || undefined, since: dayStart(filter.from), until: dayStart(filter.to, 1), before } } })).data ?? [],
    placeholderData: keepPreviousData,
  });
  const shown = entries.data?.slice(0, PAGE_SIZE) ?? [];
  const more = (entries.data?.length ?? 0) > PAGE_SIZE;
  const page = cursors.length;
  const change = (part: Partial<typeof NO_FILTER>) => {
    setFilter({ ...filter, ...part });
    setCursors([undefined]);
  };

  return (
    <Page>
      <PageHeader crumb={t('Operate')} title={t('Audit log')} />
      <OperateTabs />
      <Card className="overflow-hidden">
        <CardHeader
          title={t('Newest first')}
          actions={
            Object.values(filter).some(Boolean) && (
              <Button size="sm" variant="ghost" onClick={() => change(NO_FILTER)}>
                {t('Show all')}
              </Button>
            )
          }
        />
        <div className="grid gap-3 px-[18px] pb-4 sm:grid-cols-2 lg:grid-cols-4">
          <SelectField label={t('Who')} value={filter.actor} onChange={(event) => change({ actor: event.target.value })}>
            <option value="">{t('Everyone')}</option>
            {users.map((user) => (
              <option key={user.username} value={user.username}>
                {user.username}
              </option>
            ))}
          </SelectField>
          <TextField label={t('Action')} value={filter.action} placeholder="gate.run" onChange={(event) => change({ action: event.target.value.trim() })} />
          <TextField label={t('From day')} type="date" max={filter.to || undefined} value={filter.from} onChange={(event) => change({ from: event.target.value })} />
          <TextField label={t('To day')} type="date" min={filter.from || undefined} value={filter.to} onChange={(event) => change({ to: event.target.value })} />
        </div>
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
