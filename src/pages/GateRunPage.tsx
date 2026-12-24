import { useQueryClient } from '@tanstack/react-query';
import { Download, RotateCw, Workflow } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { keys, useGate, useRun, useStartGate } from '../api/queries';
import { useRunEvents } from '../api/runEvents';
import type { GateRun, Run } from '../api/types';
import { useAccess } from '../auth/session';
import { CheckTable, InputChanges, Kpi, ResolvedInputs, UsageCard, headlineRate, metricLabel } from '../components/release';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, ErrorState, GLOSSARY, HelpTip, IntervalTrack, Mono, Spinner, Table, Td, Th, VerdictBadge, useToast } from '../components/ui';
import { GateProgress } from '../gates/GateProgress';
import { GateSteps } from '../gates/GateSteps';
import { Page } from '../layout/AppShell';
import { formatDate, formatSeconds, suiteName } from '../lib/format';
import { GateReport } from '../lib/gateReport';
import { cn } from '../lib/utils';
import { QueuePlace } from '../runs/QueuePlace';
import { StopRunButton } from '../runs/StopRunButton';
import { t } from '../i18n';

export function GateRunPage() {
  const id = Number(useParams().id);
  const gate = useGate(id);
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

  return (
    <Page>
      <nav aria-label={t('Breadcrumb')} className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
        <Link to="/gates" className="hover:text-ink">
          {t('Gate runs')}
        </Link>
        <span>/</span>
        <span className="text-ink">
          #{gate.data.id} · {gate.data.version}
        </span>
      </nav>
      <GateHero gate={gate.data} />
      {run.data && <GateSteps steps={GateProgress.steps(gate.data, run.data, progress.nodes)} />}
      <GateActions gate={gate.data} />
      <GateFigures gate={gate.data} />
      {gate.data.summary && (
        <Card>
          <CardHeader title={t('Checks')} actions={<p className="text-xs text-ink-muted">{t('A point estimate alone never passes: the 95% lower bound must clear the threshold.')}</p>} />
          <CheckTable summary={gate.data.summary} />
        </Card>
      )}
      <UsageCard latency={gate.data.summary?.latency} usage={gate.data.usage} />
      {gate.data.changes && <InputChanges changes={gate.data.changes} />}
      {gate.data.resolved && <ResolvedInputs resolved={gate.data.resolved} />}
      <NodeTable run={run.data} live={progress.nodes} lost={progress.lost} />
    </Page>
  );
}

const TONE = { PASS: 'pass', FAIL: 'fail', NOT_ENOUGH_DATA: 'nd', ERROR: 'fail', STOPPED: 'nd' } as const;

/** The verdict, the headline rate on its scale and the reason in one sentence (canvas: Gate). */
function GateHero({ gate }: { gate: GateRun }) {
  const [project, rest] = gate.version.split('/');
  const [agent, number] = rest.split('@v');
  const rate = headlineRate(gate.summary, 'match', 'schema_valid', 'json_valid');
  const check = gate.summary?.checks.find((item) => item.name === rate?.name);
  const min = Math.min(0.5, Math.floor(((rate?.lower ?? 0.5) - 0.05) * 10) / 10);
  const tone = gate.verdict === null ? 'run' : (TONE[gate.verdict as keyof typeof TONE] ?? 'nd');
  return (
    <section className="eb-enter flex flex-wrap items-center gap-7 rounded-2xl border border-line bg-surface p-6 backdrop-blur-sm">
      <div className="flex min-w-[240px] flex-col gap-2">
        <VerdictBadge verdict={gate.verdict} className="self-start px-3.5 py-1.5 text-sm" />
        <h1 className="text-[26px] leading-tight font-semibold text-strong">
          <Link to={`/agents/${project}/${agent}?v=${number}`} className="hover:text-link">
            {gate.version}
          </Link>{' '}
          {t('on')}{' '}
          <Link to={`/suites?name=${suiteName(gate.suite)}`} className="hover:text-link">
            {gate.suite}
          </Link>
        </h1>
        <span className="text-[13px] text-ink-muted">
          {gate.trigger} · {formatDate(gate.created_at)} · {gate.created_by ?? t('schedule')}
          {gate.baseline && <> {t('· vs')} {gate.baseline}</>}
          {gate.resolved?.candidate && (
            <>
              {' '}
              · {gate.resolved.candidate.name}
              {gate.resolved.candidate.digest && <> ({gate.resolved.candidate.digest.slice(0, 15)}…)</>}
            </>
          )}
        </span>
      </div>
      <div className="flex min-w-[320px] flex-1 flex-col gap-2.5">
        {rate ? (
          <>
            <div className="flex items-center gap-1.5 text-[13px] text-ink-muted">
              {metricLabel(rate.name)} {rate.k} / {rate.n} = {rate.proportion.toFixed(2)} {t('· 95% interval [')}{rate.lower.toFixed(2)}, {rate.upper.toFixed(2)}]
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
            <div className="flex justify-between text-xs text-ink-muted">
              <span>{min.toFixed(1)}</span>
              {check?.threshold !== null && check?.threshold !== undefined && <span>{t('threshold')} {check.threshold.toFixed(2)}</span>}
              <span>1.0</span>
            </div>
          </>
        ) : null}
        <VerdictReason gate={gate} />
      </div>
    </section>
  );
}

function VerdictReason({ gate }: { gate: GateRun }) {
  const checks = gate.summary?.checks ?? [];
  const failed = checks.filter((check) => check.verdict !== 'PASS');
  const short = checks.find((check) => check.n_needed);
  const rate = headlineRate(gate.summary, 'match', 'schema_valid', 'json_valid');
  const check = checks.find((item) => item.name === rate?.name);
  let text: string;
  if (gate.verdict === null) text = t('The gate runs. The page follows its nodes and shows the checks when it ends.');
  else if (gate.verdict === 'PASS') text = t('All {0} checks passed. The version can go to production.', checks.length);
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
    <div className="flex flex-wrap items-center gap-3 rounded-[10px] bg-amber-soft px-3 py-2.5 text-[13px] leading-normal">
      <p>
        {text}
        {gate.reused && t(' This result was reused: the version and the suite did not change.')}
      </p>
      {gate.verdict === null && <QueuePlace runId={gate.run_id} />}
    </div>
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
function GateActions({ gate }: { gate: GateRun }) {
  const access = useAccess();
  const start = useStartGate();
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
      {gate.run_id && gate.verdict === null && <StopRunButton runId={gate.run_id} project={project} label={t('Stop gate {0}', gate.id)} />}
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
          <RotateCw aria-hidden className="size-4" /> {t('Re-run')}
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
            const status = live[node.node_id] ?? node.status;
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
