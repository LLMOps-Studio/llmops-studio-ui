import { MoonStar } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useNight, useNights, usePendingChanges, useStartNight } from '../api/queries';
import type { InputChange, NightSummary, RevalidationEntry } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th, VerdictBadge, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';

const OUTCOME = { ran: 'text-run', skipped: 'text-ink-muted', error: 'text-fail' } as const;

/**
 * The nightly check: each night the production versions whose gate inputs
 * changed (or whose last gate is old) get a new gate; the others keep
 * their result. Affected versions show what the next night will run.
 */
export function NightlyPage() {
  const nights = useNights();
  const canStart = useAccess()?.canAdmin('platform.admin') ?? false;
  const start = useStartNight();
  const toast = useToast();
  const [chosen, setChosen] = useState<number | null>(null);
  const shown = chosen ?? nights.data?.[0]?.id ?? null;

  const runNow = () =>
    start.mutate(undefined, {
      onSuccess: (report) => {
        setChosen(report.id);
        toast(`Check #${report.id}: ${report.ran} gate(s) started, ${report.skipped} kept.`, 'success');
      },
      onError: (error) => toast(error.message, 'error'),
    });

  return (
    <Page>
      <PageHeader
        title="Nightly checks"
        description="Each night the production versions are checked again. A gate runs only when an input changed (model, suite, dataset, corpus) or the last gate is old; otherwise the last result stays."
        actions={
          canStart && (
            <Button variant="primary" busy={start.isPending} onClick={runNow}>
              <MoonStar aria-hidden className="size-4" /> Check now
            </Button>
          )
        }
      />
      <div className="space-y-6">
        <PendingCard />
        <Card>
          <CardHeader title="Past checks" />
          {nights.error ? (
            <ErrorState error={nights.error} />
          ) : nights.isPending ? (
            <Spinner />
          ) : nights.data.length === 0 ? (
            <EmptyState title="No check yet.">The scheduler runs the first check tonight.</EmptyState>
          ) : (
            <NightTable nights={nights.data} chosen={shown} onChoose={setChosen} />
          )}
        </Card>
        {shown !== null && <NightReportCard id={shown} />}
      </div>
    </Page>
  );
}

function PendingCard() {
  const pending = usePendingChanges();
  return (
    <Card>
      <CardHeader title="Affected versions" actions={<p className="text-xs text-ink-muted">The next check runs a gate for these.</p>} />
      {pending.error ? (
        <ErrorState error={pending.error} />
      ) : pending.isPending ? (
        <Spinner />
      ) : pending.data.length === 0 ? (
        <p className="p-4 text-sm text-ink-muted">No production version has changed inputs.</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Version</Th>
              <Th>Suite</Th>
              <Th>What changed</Th>
            </tr>
          </thead>
          <tbody>
            {pending.data.map((item) => (
              <tr key={item.version}>
                <Td>
                  <Mono>{item.version}</Mono>
                </Td>
                <Td>
                  <Mono className="text-xs">{item.suite}</Mono>
                </Td>
                <Td>{item.changes === null ? 'No gate yet' : <ChangeList changes={item.changes} />}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

function ChangeList({ changes }: { changes: InputChange[] }) {
  return (
    <ul className="space-y-0.5 text-xs">
      {changes.map((change) => (
        <li key={change.field}>
          {change.field}: <Mono className="text-xs">{change.before ?? '–'}</Mono> → <Mono className="text-xs">{change.after ?? '–'}</Mono>
        </li>
      ))}
    </ul>
  );
}

function NightTable({ nights, chosen, onChoose }: { nights: NightSummary[]; chosen: number | null; onChoose: (id: number) => void }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Check</Th>
          <Th>Started</Th>
          <Th>By</Th>
          <Th>Gates run</Th>
          <Th>Kept</Th>
          <Th>Errors</Th>
        </tr>
      </thead>
      <tbody>
        {nights.map((night) => (
          <tr key={night.id} onClick={() => onChoose(night.id)} className={cn('cursor-pointer hover:bg-raised/50', night.id === chosen && 'bg-raised/60')}>
            <Td>#{night.id}</Td>
            <Td>{formatDate(night.started_at)}</Td>
            <Td>{night.started_by ?? 'schedule'}</Td>
            <Td>{night.ran}</Td>
            <Td>{night.skipped}</Td>
            <Td className={night.errors ? 'text-fail' : undefined}>{night.errors}</Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function NightReportCard({ id }: { id: number }) {
  const night = useNight(id);
  return (
    <Card>
      <CardHeader title={`Check #${id}`} />
      {night.error ? (
        <ErrorState error={night.error} />
      ) : night.isPending ? (
        <Spinner />
      ) : night.data.entries.length === 0 ? (
        <p className="p-4 text-sm text-ink-muted">No production version that you can read.</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Version</Th>
              <Th>Outcome</Th>
              <Th>Reason</Th>
              <Th>Gate</Th>
            </tr>
          </thead>
          <tbody>
            {night.data.entries.map((entry) => (
              <EntryRow key={entry.version} entry={entry} />
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

function EntryRow({ entry }: { entry: RevalidationEntry }) {
  return (
    <tr>
      <Td>
        <Mono>{entry.version}</Mono>
      </Td>
      <Td className={OUTCOME[entry.outcome]}>{entry.outcome}</Td>
      <Td className="text-xs">{entry.reason}</Td>
      <Td>
        {entry.gate_id ? (
          <Link to={`/gates/${entry.gate_id}`} className="inline-flex items-center gap-2 hover:text-primary-300">
            #{entry.gate_id} <VerdictBadge verdict={entry.verdict} />
          </Link>
        ) : (
          <span className="text-ink-muted">–</span>
        )}
      </Td>
    </tr>
  );
}
