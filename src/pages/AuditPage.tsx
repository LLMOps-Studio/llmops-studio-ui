import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/client';
import { keys } from '../api/queries';
import type { AuditEntry } from '../api/types';
import { Card, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, TextField, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatDate } from '../lib/format';

export function AuditPage() {
  const [action, setAction] = useState('');
  const entries = useQuery({
    queryKey: keys.audit(action),
    queryFn: async (): Promise<AuditEntry[]> =>
      (await api.GET('/api/v1/audit', { params: { query: { limit: 200, action: action || undefined } } })).data ?? [],
  });

  return (
    <Page>
      <PageHeader title="Audit log" description="Every change and sign-in, newest first. Only platform admins see this page." />
      <div className="mb-4 max-w-xs">
        <TextField label="Action" placeholder="version.gate_override" value={action} onChange={(e) => setAction(e.target.value.trim())} />
      </div>
      <Card>
        {entries.error ? (
          <div className="p-4">
            <ErrorState error={entries.error} />
          </div>
        ) : entries.isPending ? (
          <Spinner />
        ) : entries.data.length === 0 ? (
          <EmptyState title="No entries." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Time</Th>
                <Th>Actor</Th>
                <Th>Action</Th>
                <Th>Target</Th>
                <Th>Reason</Th>
              </tr>
            </thead>
            <tbody>
              {entries.data.map((entry) => (
                <tr key={entry.id}>
                  <Td className="whitespace-nowrap">{formatDate(entry.at)}</Td>
                  <Td>{entry.actor ?? 'system'}</Td>
                  <Td>
                    <Mono>{entry.action}</Mono>
                  </Td>
                  <Td>
                    <Mono>{entry.target}</Mono>
                  </Td>
                  <Td>{entry.reason || <span className="text-ink-muted">none</span>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </Page>
  );
}
