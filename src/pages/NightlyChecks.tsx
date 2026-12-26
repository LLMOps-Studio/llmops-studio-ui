import { MoonStar } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useOperation } from '../api/platform';
import { useNight, useNights, usePendingChanges, useStartNight, useSystemStatus } from '../api/queries';
import type { InputChange, NightSummary, RevalidationEntry } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, Spinner, StateBar, Table, Td, Th, VerdictBadge, useToast } from '../components/ui';
import { formatAgo, formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { t } from '../i18n';
import { localHour } from '../operate/hours';
import { CheckSettings } from '../operate/CheckSettings';
import { LiveVersionsCard } from './LiveVersionsCard';

/** After this time without a check, something is wrong with the scheduler. */
const PROOF_HOURS = 26;
const OUTCOME = { ran: 'text-run', skipped: 'text-ink-muted', error: 'text-fail' } as const;

/**
 * Each night the production
 * versions whose gate inputs changed (or whose last gate is old) get a new
 * gate; the others keep their result. Affected versions show what the
 * next night will run.
 */
export function NightlyChecks() {
  const nights = useNights();
  const canStart = useAccess()?.canAdmin('platform.admin') ?? false;
  const start = useStartNight();
  const operation = useOperation(canStart).data;
  const hour = operation?.nightly_hour_utc;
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

  const on = useSystemStatus().data?.nightly_on ?? true;
  const last = nights.data?.[0];
  const late = last !== undefined && Date.now() - new Date(last.started_at).getTime() > (operation?.proof_hours ?? PROOF_HOURS) * 3_600_000;
  return (
    <>
      {nights.data && (
        <StateBar
          label={t('State')}
          state={!on ? t('OFF') : !last ? t('NO CHECK YET') : late ? t('NOT RUNNING') : t('RUNNING')}
          tone={!on ? 'none' : !last ? 'none' : late ? 'bad' : 'good'}
          line={
            !on
              ? t('No check starts by itself. A gate by hand still checks a version.')
              : !last
                ? t('The scheduler runs the first check tonight.')
                : late
                ? t('No check since {0}. Look at the scheduler.', formatDate(last.started_at))
                : hour === undefined
                  ? t('Last check {0}, the next one tonight.', formatAgo(last.started_at))
                  : t('last check {0}, next at {1}', formatAgo(last.started_at), localHour(hour))
          }
        >
          {canStart && (
            <Button busy={start.isPending} onClick={runNow}>
              <MoonStar aria-hidden className="size-4" /> {t('Check now')}
            </Button>
          )}
        </StateBar>
      )}
      <div className="grid items-start gap-3.5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <LiveVersionsCard night={last?.id ?? null} />
          <Card className="overflow-hidden">
            <CardHeader title={t('Past checks')} />
            {nights.error ? (
              <ErrorState error={nights.error} />
            ) : nights.isPending ? (
              <Spinner />
            ) : nights.data.length === 0 ? (
              <EmptyState title={t('No check yet.')}>{on && t('The scheduler runs the first check tonight.')}</EmptyState>
            ) : (
              <NightTable nights={nights.data} chosen={shown} onChoose={setChosen} />
            )}
          </Card>
          {shown !== null && <NightReportCard id={shown} />}
        </div>
        <div className="flex min-w-0 flex-col gap-3.5">
          {canStart && <CheckSettings />}
          <NextCheck />
        </div>
      </div>
    </>
  );
}

/** What the next check will run, and why. */
function NextCheck() {
  const pending = usePendingChanges();
  return (
    <Card aria-label={t('Affected versions')}>
      <CardHeader title={t('Next check')} note={pending.data && t('{0} to run', pending.data.length)} />
      <div className="flex flex-col gap-2.5 border-t border-line px-[18px] py-3.5 text-[13px]">
        {pending.error ? (
          <ErrorState error={pending.error} />
        ) : pending.isPending ? (
          <Spinner />
        ) : pending.data.length === 0 ? (
          <span className="text-ink-soft">{t('No production version has changed inputs.')}</span>
        ) : (
          pending.data.map((item) => (
            <span key={item.version}>
              <b className="block font-semibold text-strong">{item.version}</b>
              <Mono className="text-xs">{item.suite}</Mono> · {item.changes === null ? t('no gate yet') : <ChangeList changes={item.changes} />}
            </span>
          ))
        )}
        <span className="text-xs leading-normal text-ink-muted">
          {t('A version runs again only when an input changed (model, suite, dataset, corpus) or its last gate is old; otherwise the last result stays.')}
        </span>
      </div>
    </Card>
  );
}

function ChangeList({ changes }: { changes: InputChange[] }) {
  return (
    <span className="text-xs">
      {changes.map((change, index) => (
        <span key={change.field}>
          {index > 0 && ', '}
          {change.field} {t('changed (')}
          <Mono className="text-xs">{change.before ?? '–'}</Mono> → <Mono className="text-xs">{change.after ?? '–'}</Mono>)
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
          <tr key={night.id} onClick={() => onChoose(night.id)} className={cn('cursor-pointer hover:bg-raised/50', night.id === chosen && 'bg-amber-soft/45')}>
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
      <Td className={OUTCOME[entry.outcome]}>{t(entry.outcome)}</Td>
      <Td className="text-xs">{t(entry.reason)}</Td>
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
