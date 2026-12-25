import { useQueryClient } from '@tanstack/react-query';
import { Download, Play, RotateCw, Workflow } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { keys, useGate, useProjects, useRun, useStartGate } from '../api/queries';
import { useContinueGate } from '../api/suites';
import { useRunEvents } from '../api/runEvents';
import type { GateRun, Run } from '../api/types';
import { useAccess } from '../auth/session';
import { CheckTable, InputChanges, Kpi, ResolvedInputs, UsageCard, headlineRate, metricLabel } from '../components/release';
import {
  BUTTON_BASE,
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  Button,
  Card,
  CardHeader,
  ErrorState,
  GLOSSARY,
  HelpTip,
  IntervalTrack,
  Mono,
  PageHeader,
  Spinner,
  StateBar,
  Table,
  Td,
  Th,
  useToast,
  type StateTone,
} from '../components/ui';
import { GateProgress } from '../gates/GateProgress';
import { GateEvents, GateProgressCard } from '../gates/GateStory';
import { Page } from '../layout/AppShell';
import { formatSeconds, suiteName } from '../lib/format';
import { GateReport } from '../lib/gateReport';
import { cn } from '../lib/utils';
import { QueuePlace } from '../runs/QueuePlace';
import { RunControls } from '../runs/RunControls';
import { t } from '../i18n';
import { NotesCard } from './NotesCard';

export function GateRunPage() {
  const id = Number(useParams().id);
  const gate = useGate(id);
  const projects = useProjects().data;
  const run = useRun(gate.data?.run_id);
  const queryClient = useQueryClient();
  const progress = useRunEvents(gate.data?.verdict === null ? gate.data.run_id : null, () => {
    void queryClient.invalidateQueries({ queryKey: keys.gate(id) });
    if (gate.data?.run_id) void queryClient.invalidateQueries({ queryKey: keys.run(gate.data.run_id) });
  });

  if (gate.error) {
    return (
      <Page>
        <ErrorState error={gate.error} />
      </Page>
    );
  }
  if (gate.isPending) return <Spinner />;

  const [project, rest] = gate.data.version.split('/');
  const [agent, number] = rest.split('@v');
  const count = run.data && GateProgress.answers(run.data);
  const paused = gate.data.verdict === null && run.data?.status === 'paused';
  const silent = gate.data.verdict === null && run.data ? GateProgress.silentFor(run.data) : 0;
  return (
    <Page>
      <PageHeader
        crumb={
          <>
            {project} /{' '}
            <Link to="/gates" className="hover:text-ink">
              {t('Gates')}
            </Link>{' '}
            /{' '}
            <Link to={`/agents/${project}/${agent}?v=${number}`} className="hover:text-ink">
              {`${agent} v${number}`}
            </Link>
          </>
        }
        title={t('Gate #{0}', gate.data.id)}
      />
      <StateBar
        label={t('State')}
        state={paused ? t('PAUSED') : silent > 0 ? t('NO ANSWER') : gate.data.verdict === null ? t('RUNNING') : t(gate.data.verdict.replaceAll('_', ' '))}
        tone={paused ? 'late' : silent > 0 ? 'bad' : (BAR_TONE[gate.data.verdict ?? 'RUNNING'] ?? 'none')}
        line={
          paused ? (
            t('{0} of {1} answers are kept. Resume it to get the verdict.', count?.done ?? 0, count?.total ?? '?')
          ) : silent > 0 ? (
            t('for {0} min. The model does not answer. Wait, or stop the gate; the answers so far stay.', silent)
          ) : (
            <VerdictReason gate={gate.data} count={run.data && GateProgress.answers(run.data)} />
          )
        }
      >
        <GateActions gate={gate.data} status={run.data?.status ?? 'running'} left={count ? count.total - count.done : undefined} />
      </StateBar>
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3.5">
          {gate.data.summary && (
            <Card className="overflow-hidden">
              <CardHeader title={t('Checks')} note={t('A point estimate alone never passes: the 95% lower bound must clear the threshold.')} />
              <CheckTable summary={gate.data.summary} />
            </Card>
          )}
          {run.data && <GateProgressCard steps={GateProgress.steps(gate.data, run.data, progress.nodes)} />}
          <GateEvents gate={gate.data} run={run.data} />
        </div>
        <GateCard gate={gate.data} />
      </div>
      <GateFigures gate={gate.data} />
      <UsageCard latency={gate.data.summary?.latency} usage={gate.data.usage} />
      {gate.data.changes && <InputChanges changes={gate.data.changes} />}
      {gate.data.resolved && <ResolvedInputs resolved={gate.data.resolved} />}
      <NodeTable run={run.data} live={progress.nodes} lost={progress.lost} />
      <NotesCard project={project} team={projects?.find((item) => item.slug === project)?.team ?? null} kind="gate" target={String(gate.data.id)} title={t('Comments on this gate run')} />
    </Page>
  );
}

const BAR_TONE: Record<string, StateTone> = { PASS: 'good', FAIL: 'bad', ERROR: 'bad', NOT_ENOUGH_DATA: 'wait', RUNNING: 'wait' };
const TONE = { PASS: 'pass', FAIL: 'fail', NOT_ENOUGH_DATA: 'nd', ERROR: 'fail', STOPPED: 'nd' } as const;

/** What the gate tested, and its headline rate on its scale. */
function GateCard({ gate }: { gate: GateRun }) {
  const rate = headlineRate(gate.summary, 'match', 'schema_valid', 'json_valid', 'security_recall');
  const check = gate.summary?.checks.find((item) => item.name === rate?.name);
  const min = Math.min(0.5, Math.floor(((rate?.lower ?? 0.5) - 0.05) * 10) / 10);
  const tone = gate.verdict === null ? 'run' : (TONE[gate.verdict as keyof typeof TONE] ?? 'nd');
  const model = gate.resolved?.candidate;
  return (
    <Card className="flex flex-col gap-4 p-[18px]">
      {rate && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5 text-[13px] text-ink-muted">
            {metricLabel(rate.name)} · {t('{0} of {1} right', rate.k, rate.n)}
            <HelpTip label={t('Why {0}?', gate.verdict ?? 'running')} title={t('Why this verdict?')} text={GLOSSARY.wilson} align="right" />
          </div>
          <IntervalTrack
            size="lg"
            min={min}
            lower={rate.lower}
            upper={rate.upper}
            point={rate.proportion}
            threshold={check?.threshold}
            tone={tone}
            label={t('interval {0} to {1}', rate.lower.toFixed(3), rate.upper.toFixed(3))}
          />
          <span className="font-mono text-[13px] text-ink">
            {rate.proportion.toFixed(2)} [{rate.lower.toFixed(2)}, {rate.upper.toFixed(2)}]
            {check?.threshold !== null && check?.threshold !== undefined && ` ${rate.lower >= check.threshold ? '≥' : '<'} ${check.threshold.toFixed(2)}`}
          </span>
        </div>
      )}
      <dl className="grid grid-cols-[88px_1fr] gap-x-3 gap-y-2 text-[13px]">
        <dt className="text-ink-muted">{t('Suite')}</dt>
        <dd>
          <Link to={`/suites?name=${suiteName(gate.suite)}`} className="text-link hover:underline">
            {gate.suite}
          </Link>
        </dd>
        {model && (
          <>
            <dt className="text-ink-muted">{t('Model')}</dt>
            <dd className="break-words" title={model.digest ?? undefined}>
              {model.name}
            </dd>
          </>
        )}
        {gate.baseline && (
          <>
            <dt className="text-ink-muted">{t('Compared with')}</dt>
            <dd className="break-words">{gate.baseline}</dd>
          </>
        )}
      </dl>
    </Card>
  );
}

function VerdictReason({ gate, count }: { gate: GateRun; count: { done: number; total: number } | undefined }) {
  const checks = gate.summary?.checks ?? [];
  const failed = checks.filter((check) => check.verdict !== 'PASS');
  const short = checks.find((check) => check.n_needed);
  const rate = headlineRate(gate.summary, 'match', 'schema_valid', 'json_valid');
  const check = checks.find((item) => item.name === rate?.name);
  let text: string;
  if (gate.verdict === null) text = count ? t('{0} of {1} answers', count.done, count.total) : t('The gate runs. The page follows its nodes and shows the checks when it ends.');
  else if (gate.verdict === 'PASS') text = t('All {0} checks passed. The version can go to production.', checks.length);
  else if (gate.verdict === 'STOPPED' && gate.can_continue && count) text = t('{0} answers are kept, no verdict.', count.done);
  else if (gate.verdict === 'STOPPED') text = t('The gate was stopped before it ended. It gives no verdict; an earlier verdict of this version stays. Re-run it to get one.');
  else if (gate.verdict === 'ERROR') text = t('The run stopped with an error before the gate node. Look at the failed node below.');
  else {
    const bound =
      rate && check?.threshold !== null && check?.threshold !== undefined && rate.lower < check.threshold
        ? t('The lower bound {0} is below {1}. ', rate.lower.toFixed(2), check.threshold.toFixed(2))
        : '';
    const more = short?.n_needed ? t('{0} items are not enough to prove the rate: about {1} items would be needed. ', short.n, short.n_needed) : '';
    text = t('{0}{1}{2} of {3} checks did not pass: {4}. Promotion to production is blocked.', bound, more, failed.length, checks.length, failed.map((item) => metricLabel(item.name)).join(', '));
  }
  return (
    <>
      {text}
      {gate.reused && t(' This result was reused: the version and the suite did not change.')}
      {gate.verdict === null && <QueuePlace runId={gate.run_id} />}
    </>
  );
}

/** Four figure cards under the verdict (canvas: Gate). */
function GateFigures({ gate }: { gate: GateRun }) {
  const latency = gate.summary?.latency;
  const usage = gate.usage;
  const tokens = usage ? usage.prompt_tokens + usage.completion_tokens : null;
  const k = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(1)} k` : String(value));
  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      <Kpi
        label={t('Latency p50 / p95')}
        value={latency ? `${formatSeconds(latency.p50)} / ${formatSeconds(latency.p95)}` : '–'}
        hint={latency ? t('n = {0} calls', latency.n) : t('no calls yet')}
        help="p95"
      />
      <Kpi
        label={t('Time to first token')}
        value={latency?.ttft_p50 !== null && latency?.ttft_p50 !== undefined ? formatSeconds(latency.ttft_p50) : '–'}
        hint={latency?.ttft_n ? `p50 · n = ${latency.ttft_n}` : t('not streamed')}
      />
      <Kpi label={t('Tokens')} value={tokens !== null ? k(tokens) : '–'} hint={usage ? t('in {0} · out {1}', k(usage.prompt_tokens), k(usage.completion_tokens)) : t('no usage yet')} />
      <Kpi
        label={t('Dataset')}
        value={gate.resolved?.dataset_sha256 ? 'pinned' : 'built-in'}
        hint={gate.resolved?.dataset_sha256 ? t('sha256 {0}…{1}', gate.resolved.dataset_sha256.slice(0, 4), gate.resolved.dataset_sha256.slice(-4)) : t('suite {0}', gate.suite)}
      />
    </div>
  );
}

/** Open in Studio, the report and a new run of the same gate. */
function GateActions({ gate, status, left }: { gate: GateRun; status: Run['status']; left: number | undefined }) {
  const access = useAccess();
  const start = useStartGate();
  const resume = useContinueGate();
  const navigate = useNavigate();
  const toast = useToast();
  const [project, rest] = gate.version.split('/');
  const [agent, number] = rest.split('@v');
  const rerun = () =>
    start.mutate(
      { project, agent, number: Number(number), suite: suiteName(gate.suite), force: true },
      {
        onSuccess: (next) => navigate(`/gates/${next.id}`),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <div className="flex flex-wrap gap-2.5">
      {gate.run_id && gate.verdict === null && <RunControls runId={gate.run_id} project={project} status={status} stopLabel={t('Stop gate {0}', gate.id)} />}
      {gate.verdict === 'PASS' && (
        <Link to={`/agents/${project}/${agent}?v=${number}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, 'min-h-9', BUTTON_VARIANTS.primary)}>
          {t('Go to v{0}', number)}
        </Link>
      )}
      {gate.run_id && (
        <Link to={`/studio?run=${gate.run_id}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, 'min-h-9', BUTTON_VARIANTS.secondary)}>
          <Workflow aria-hidden className="size-4" /> {t('Open in Studio')}
        </Link>
      )}
      <Button size="sm" className="min-h-9" onClick={() => new GateReport(gate).download()} disabled={gate.verdict === null}>
        <Download aria-hidden className="size-4" /> {t('Export report')}
      </Button>
      {access?.canIn('gate.run', access.teamOf(project), project) && (
        <Button size="sm" className="min-h-9" onClick={rerun} busy={start.isPending} disabled={gate.verdict === null}>
          <RotateCw aria-hidden className="size-4" /> {gate.can_continue ? t('Start again') : t('Re-run')}
        </Button>
      )}
      {gate.can_continue && access?.canIn('gate.run', access.teamOf(project), project) && (
        <Button
          size="sm"
          variant="primary"
          className="min-h-9"
          busy={resume.isPending}
          onClick={() => resume.mutate(gate.id, { onSuccess: (next) => navigate(`/gates/${next.id}`), onError: (error) => toast(error.message, 'error') })}
        >
          <Play aria-hidden className="size-4" /> {left ? t('Continue with {0} rows', left) : t('Continue')}
        </Button>
      )}
    </div>
  );
}

const NODE_STATUS: Record<string, string> = {
  succeeded: 'text-pass',
  stopped: 'text-ink-muted',
  failed: 'text-fail',
  running: 'text-run',
  skipped: 'text-ink-muted',
  pending: 'text-ink-muted',
};

function NodeTable({ run, live, lost }: { run: Run | undefined; live: Record<string, string>; lost: boolean }) {
  if (!run) return null;
  return (
    <Card>
      <CardHeader title={t('Workflow nodes ({0})', run.nodes.length)} actions={lost && <p className="text-xs text-warn">{t('Live updates stopped. Reload the page.')}</p>} />
      <Table>
        <thead>
          <tr>
            <Th>{t('Node')}</Th>
            <Th>{t('Type')}</Th>
            <Th>{t('Status')}</Th>
            <Th>{t('Duration')}</Th>
            <Th>{t('Error')}</Th>
          </tr>
        </thead>
        <tbody>
          {run.nodes.map((node) => {
            const status = GateProgress.statusOf(run, node, live);
            return (
              <tr key={node.node_id}>
                <Td>
                  <Mono>{node.node_id}</Mono>
                </Td>
                <Td className="text-xs">{node.node_type}</Td>
                <Td className={cn('text-xs font-medium', NODE_STATUS[status])}>{status}</Td>
                <Td>{node.duration_s === null || node.duration_s === undefined ? '–' : <Mono>{formatSeconds(node.duration_s)}</Mono>}</Td>
                <Td className="max-w-md text-xs text-fail">{node.error_message}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
