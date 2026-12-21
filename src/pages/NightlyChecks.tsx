import { MoonStar } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useNight, useNights, usePendingChanges, useStartNight } from '../api/queries';
import type { InputChange, NightSummary, RevalidationEntry } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, Spinner, Table, Td, Th, VerdictBadge, useToast } from '../components/ui';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { t } from '../i18n';

const OUTCOME = { ran: 'text-run', skipped: 'text-ink-muted', error: 'text-fail' } as const;

/**
 * The Nightly tab of the Gate runs page. Each night the production
 * versions whose gate inputs changed (or whose last gate is old) get a new
 * gate; the others keep their result. Affected versions show what the
 * next night will run.
 */
export function NightlyChecks() {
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
        toast(t('Check #{0}: {1} gate(s) started, {2} kept.', report.id, report.ran, report.skipped), 'success');
      },
      onError: (error) => toast(error.message, 'error'),
    });

  return (
    <>
      <NextCheck canStart={canStart} busy={start.isPending} onRun={runNow} />
      <Card>
        <CardHeader title={t('Past checks')} />
        {nights.error ? (
          <ErrorState error={nights.error} />
        ) : nights.isPending ? (
          <Spinner />
        ) : nights.data.length === 0 ? (
          <EmptyState title={t('No check yet.')}>{t('The scheduler runs the first check tonight.')}</EmptyState>
        ) : (
          <NightTable nights={nights.data} chosen={shown} onChoose={setChosen} />
        )}
      </Card>
      {shown !== null && <NightReportCard id={shown} />}
    </>
  );
}

/** The next nightly check: the affected versions and why (canvas: Gate runs, Nightly). */
function NextCheck({ canStart, busy, onRun }: { canStart: boolean; busy: boolean; onRun: () => void }) {
  const pending = usePendingChanges();
  const count = pending.data?.length ?? 0;
  return (
    <section aria-label={t('Affected versions')} className="eb-enter flex flex-wrap items-center gap-5 rounded-[14px] border border-primary-500 bg-surface px-5 py-[18px] backdrop-blur-sm">
      <div className="flex min-w-[280px] flex-1 flex-col gap-1">
        <span className="text-[15px] font-semibold text-strong">
          {t('Affected versions ·')} {pending.isPending ? '…' : t('{0} production version{1}', count, count === 1 ? '' : 's')} {t('at the next check')}
        </span>
        <span className="text-[13px] text-ink-muted">
          {t('A version runs again only when an input changed (model, suite, dataset, corpus) or its last gate is old; otherwise the last result stays.')}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 text-[13px]">
        {pending.error ? (
          <ErrorState error={pending.error} />
        ) : pending.isPending ? (
          <Spinner />
        ) : count === 0 ? (
          <span className="text-ink-muted">{t('No production version has changed inputs.')}</span>
        ) : (
          pending.data.map((item) => (
            <span key={item.version}>
              <b className="font-semibold text-strong">{item.version}</b> · <Mono className="text-xs">{item.suite}</Mono> ·{' '}
              {item.changes === null ? t('no gate yet') : <ChangeList changes={item.changes} />}
            </span>
          ))
        )}
      </div>
      {canStart && (
        <Button variant="primary" busy={busy} onClick={onRun}>
          <MoonStar aria-hidden className="size-4" /> {t('Check now')}
        </Button>
      )}
    </section>
  );
}

function ChangeList({ changes }: { changes: InputChange[] }) {
  return (
    <span className="text-xs">
      {changes.map((change, index) => (
        <span key={change.field}>
          {index > 0 && ', '}
          {change.field} {t('changed (')}<Mono className="text-xs">{change.before ?? '–'}</Mono> → <Mono className="text-xs">{change.after ?? '–'}</Mono>)
        </span>
      ))}
    </span>
  );
}

function NightTable({ nights, chosen, onChoose }: { nights: NightSummary[]; chosen: number | null; onChoose: (id: number) => void }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>{t('Check')}</Th>
          <Th>{t('Started')}</Th>
          <Th>{t('By')}</Th>
          <Th>{t('Gates run')}</Th>
          <Th>{t('Kept')}</Th>
          <Th>{t('Errors')}</Th>
        </tr>
      </thead>
      <tbody>
        {nights.map((night) => (
          <tr key={night.id} onClick={() => onChoose(night.id)} className={cn('cursor-pointer hover:bg-raised/50', night.id === chosen && 'bg-raised/60')}>
            <Td>#{night.id}</Td>
            <Td>{formatDate(night.started_at)}</Td>
            <Td>{night.started_by ?? t('schedule')}</Td>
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
      <CardHeader title={t('Check #{0}', id)} />
      {night.error ? (
        <ErrorState error={night.error} />
      ) : night.isPending ? (
        <Spinner />
      ) : night.data.entries.length === 0 ? (
        <p className="p-4 text-sm text-ink-muted">{t('No production version that you can read.')}</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t('Version')}</Th>
              <Th>{t('Outcome')}</Th>
              <Th>{t('Reason')}</Th>
              <Th>{t('Gate')}</Th>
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
          <Link to={`/gates/${entry.gate_id}`} className="inline-flex items-center gap-2 hover:text-link">
            #{entry.gate_id} <VerdictBadge verdict={entry.verdict} />
          </Link>
        ) : (
          <span className="text-ink-muted">–</span>
        )}
      </Td>
    </tr>
  );
}
