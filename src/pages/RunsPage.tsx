import { GitCompareArrows, Workflow } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useRuns, useSavedWorkflows, useSystemStatus } from '../api/queries';
import type { RunSummary } from '../api/types';
import { Button, Card, EmptyState, ErrorState, Mono, PageHeader, Pager, Progress, SelectField, Spinner } from '../components/ui';
import { useAccess } from '../auth/session';
import { Page } from '../layout/AppShell';
import { formatAgo, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { QueuePlace } from '../runs/QueuePlace';
import { RunQueueCard } from '../runs/RunQueueCard';
import { RunControls } from '../runs/RunControls';
import { t } from '../i18n';

const PILL = {
  succeeded: { label: t('DONE'), className: 'bg-pass-bg text-pass', tone: 'pass', value: 1 },
  failed: { label: t('FAILED'), className: 'bg-fail-bg text-fail', tone: 'fail', value: 1 },
  stopped: { label: t('STOPPED'), className: 'bg-nd-bg text-nd', tone: 'nd', value: 1 },
  paused: { label: t('PAUSED'), className: 'bg-late-bg text-late', tone: 'nd', value: 0.6 },
  running: { label: t('RUNNING'), className: 'bg-run-bg text-run', tone: 'run', value: 0.6 },
  queued: { label: t('QUEUED'), className: 'bg-nd-bg text-nd', tone: 'nd', value: 0 },
} as const;

const PAGE = 24;

/** Workflow runs as cards; two chosen runs open the compare page (canvas: Runs). */
export function RunsPage() {
  const [params, setParams] = useSearchParams();
  const workflowId = params.get('workflow') ? Number(params.get('workflow')) : null;
  const [offset, setOffset] = useState(0);
  const runs = useRuns(workflowId, offset, PAGE);
  const workflows = useSavedWorkflows();
  const system = useSystemStatus();
  const [chosen, setChosen] = useState<string[]>([]);
  const navigate = useNavigate();
  const canVersion = useAccess()?.can('version.create') ?? false;

  const toggle = (id: string) => setChosen((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-2)));
  const seen = useRef(new Map<string, RunSummary>());
  for (const run of runs.data?.runs ?? []) seen.current.set(run.id, run);
  // The two chosen runs can be on different pages.
  const picked = chosen.flatMap((id) => seen.current.get(id) ?? []);
  const queue = system.data?.runs;

  return (
    <Page>
      <PageHeader
        title={t('Runs')}
        description={t('Workflow runs of this project, from Studio and gates. Choose two to compare.')}
        actions={
          queue && (
            <span className="flex items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px]">
              <span aria-hidden className="size-2 rounded-full bg-primary-500" />
              {t('Queue:')} {queue.running} {t('running ·')} {queue.waiting} {t('waiting')}
            </span>
          )
        }
      />
      <div className="max-w-xs">
        <SelectField
          label={t('Workflow')}
          value={workflowId ?? ''}
          onChange={(event) => {
            setChosen([]);
            setOffset(0);
            setParams(event.target.value ? { workflow: event.target.value } : {});
          }}
        >
          <option value="">{t('All runs')}</option>
          {(workflows.data ?? []).map((workflow) => (
            <option key={workflow.id} value={workflow.id}>
              {workflow.name}
            </option>
          ))}
        </SelectField>
      </div>
      {runs.error ? (
        <ErrorState error={runs.error} />
      ) : runs.isPending ? (
        <Spinner />
      ) : runs.data.total === 0 ? (
        <Card>
          <EmptyState title={t('No runs yet.')}>{t('Run a workflow in Studio. Save it first to see its runs here by workflow.')}</EmptyState>
        </Card>
      ) : (
        <ul aria-label={t('Runs')} className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {runs.data.runs.map((run) => {
            const pill = PILL[run.status];
            const on = chosen.includes(run.id);
            const short = run.id.slice(0, 8);
            return (
              <li
                key={run.id}
                className={cn('eb-enter flex flex-col gap-2.5 rounded-[14px] border bg-surface p-4 backdrop-blur-sm transition', on ? 'border-primary-500' : 'border-line hover:border-line-strong')}
              >
                <div className="flex items-center gap-2">
                  <input type="checkbox" aria-label={t('Choose run {0}', short)} checked={on} onChange={() => toggle(run.id)} className="size-[18px] accent-[#f59e0b]" />
                  <Mono className="text-sm font-semibold text-strong">Run {short}</Mono>
                  <span className="flex-1" />
                  <span className={cn('rounded-full px-2.5 py-[3px] text-[11px] font-bold', pill.className)}>{pill.label}</span>
                </div>
                <Progress value={pill.value} tone={pill.tone} label={t('Run {0}: {1}', short, run.status)} />
                <div className="flex flex-wrap gap-3 text-xs text-ink-muted">
                  <span>
                    <Mono className="text-xs">{run.workflow_version ?? run.workflow_name}</Mono>
                    {!run.workflow_version && <span className="ml-1.5">{t('not saved')}</span>}
                  </span>
                  <span>
                    {formatAgo(run.created_at)}
                    {run.finished_at && ` · ${formatSeconds((Date.parse(run.finished_at) - Date.parse(run.created_at)) / 1000)}`}
                  </span>
                </div>
                <div className="text-[13px]">{run.status === 'queued' ? <QueuePlace runId={run.id} /> : run.status === 'running' ? t('running now') : run.status === 'paused' ? t('waits until someone resumes it') : run.status === 'failed' ? t('stopped with an error') : run.status === 'stopped' ? t('stopped by a user') : t('finished')}</div>
                <div className="mt-auto flex flex-wrap items-center justify-end gap-3 border-t border-line pt-2.5">
                  {(run.status === 'queued' || run.status === 'running' || run.status === 'paused') && <RunControls runId={run.id} project={run.project ?? ''} status={run.status} name={short} stopLabel={t('Stop run {0}', short)} />}
                  {canVersion && run.status === 'succeeded' && (
                    <Link to={`/runs/${run.id}/version`} className="text-xs text-link hover:underline">
                      {t('Create version')}
                    </Link>
                  )}
                  <Link
                    to={`/studio?run=${run.id}`}
                    aria-label={t('Open run {0} in Studio', short)}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-xs text-ink transition-colors hover:border-primary-500"
                  >
                    <Workflow aria-hidden className="size-3.5" /> {t('Open in Studio')}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager offset={offset} limit={PAGE} total={runs.data?.total ?? 0} onChange={setOffset} />
      <section
        aria-label={t('Chosen runs')}
        className={cn('flex flex-wrap items-center gap-4 rounded-[14px] border bg-surface px-5 py-[18px] backdrop-blur-sm', picked.length === 2 ? 'border-primary-500' : 'border-line')}
      >
        <span className="text-[15px] font-semibold text-strong">
          {picked.length} {t('run')}{picked.length === 1 ? '' : 's'} {t('chosen')}
        </span>
        <span className="text-[13px] text-ink-muted">
          {picked.length === 2 ? picked.map((run) => run.workflow_version ?? run.workflow_name).join(' and ') : t('Choose two runs to compare their settings and results.')}
        </span>
        <span className="flex-1" />
        <Button variant="primary" disabled={chosen.length !== 2} onClick={() => navigate(`/runs/compare?a=${chosen[0]}&b=${chosen[1]}`)}>
          <GitCompareArrows aria-hidden className="size-4" /> {t('Compare')}
        </Button>
      </section>
      <RunQueueCard />
    </Page>
  );
}
