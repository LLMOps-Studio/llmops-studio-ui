import { ModelName } from '../agent/ModelPlace';
import { useObservability } from '../api/queries';
import type { LatencyRow } from '../api/types';
import { Kpi } from '../components/release';
import { Card, EmptyState, ErrorState, Eyebrow, Mono, PageHeader, Spinner, Term } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatSeconds } from '../lib/format';
import { t } from '../i18n';

function seconds(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  // Gateway overhead is a few milliseconds.
  return value < 0.1 ? `${(value * 1000).toFixed(1)} ms` : formatSeconds(value);
}

/** Gateway figures as cards and bars (canvas: Observability). */
export function ObservabilityPage() {
  const report = useObservability();
  return (
    <Page>
      <PageHeader
        title={t('Observability')}
        description={
          report.data?.reachable
            ? t('Every model call goes through the gateway. Figures {0}.', report.data.window)
            : t('Every model call goes through the gateway. Latency is shown as percentiles with n; means are not shown.')
        }
      />
      {report.error ? (
        <ErrorState error={report.error} />
      ) : report.isPending ? (
        <Spinner />
      ) : !report.data.reachable || !report.data.totals ? (
        <Card>
          <EmptyState title={t('The gateway does not answer.')}>{t('Start the platform with make up. Numbers appear after the first model call.')}</EmptyState>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
            <Kpi label={t('Requests')} value={report.data.totals.n.toLocaleString()} hint={report.data.window} />
            <Kpi label="p50" value={seconds(report.data.totals.p50_s)} hint={t('all models')} />
            <Kpi label="p95" value={seconds(report.data.totals.p95_s)} hint={t('95% of calls are faster')} help="p95" />
            <Kpi label={t('Tokens')} value={compact(report.data.rows.reduce((sum, row) => sum + row.tokens, 0))} hint={t('{0} key and model pairs', report.data.rows.length)} />
            <Kpi label={t('Rejected')} value={report.data.totals.rejected} hint={t('limits and quotas')} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="flex flex-col gap-3 px-5 py-[18px]">
              <h2 className="text-[15px] font-semibold text-strong">{t('Gateway and queue')}</h2>
              <dl className="flex flex-col gap-2 text-[13px]">
                <Line label={<Term name="overhead">{t('Gateway overhead p95')}</Term>} value={seconds(report.data.totals.overhead_p95_s)} />
                <Line label={t('Queue wait p95')} value={seconds(report.data.totals.queue_wait_p95_s)} />
                <Line label={t('Runs')} value={`${report.data.runs.running} running · ${report.data.runs.waiting} waiting`} />
              </dl>
              <Eyebrow className="mt-2">{t('Rejections')}</Eyebrow>
              {report.data.rejections.length === 0 ? (
                <p className="text-[13px] text-ink-muted">{t('none')}</p>
              ) : (
                <ul className="flex flex-col gap-1.5 text-[13px]">
                  {report.data.rejections.map((item) => (
                    <li key={`${item.key}-${item.reason}`}>{`${item.count} ${item.reason} (${item.key})`}</li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="flex flex-col gap-2.5 px-5 py-[18px]">
              <h2 className="text-[15px] font-semibold text-strong">{t('Latency by key and model')}</h2>
              {report.data.rows.length === 0 ? (
                <EmptyState title={t('No model calls yet.')}>{t('Run a gate or a lab: each call through the gateway is counted here.')}</EmptyState>
              ) : (
                <LatencyBars rows={report.data.rows} />
              )}
            </Card>
          </div>
        </>
      )}
    </Page>
  );
}

function Line({ label, value }: { label: React.ReactNode; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}

function compact(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(value >= 100_000 ? 0 : 1)} k` : String(value);
}

/** p50 in amber and the rest up to p95 in grey, on one scale for every row. */
function LatencyBars({ rows }: { rows: LatencyRow[] }) {
  const top = Math.max(...rows.map((row) => row.p95_s ?? 0), 0.001);
  const width = (value: number | null | undefined) => `${((value ?? 0) / top) * 100}%`;
  return (
    <ul className="flex flex-col">
      {rows.map((row) => (
        <li key={`${row.key}-${row.model}`} className="flex flex-col gap-1.5 py-2">
          <div className="flex flex-wrap gap-2.5 text-[13px]">
            <Mono className="font-semibold text-strong">{row.key || '—'}</Mono>
            <ModelName name={row.model} className="text-ink-muted" />
            <span className="flex-1" />
            <Mono className="text-xs">
              p50 {seconds(row.p50_s)} · p95 {seconds(row.p95_s)} · p99 {seconds(row.p99_s)} · <Term name="n">n</Term> {row.n.toLocaleString()}
              {row.ttft_p95_s !== null && row.ttft_p95_s !== undefined && t(' · TTFT p95 {0}', seconds(row.ttft_p95_s))}
            </Mono>
          </div>
          <div role="img" aria-label={`${row.key} ${row.model}: p50 ${seconds(row.p50_s)}, p95 ${seconds(row.p95_s)}`} className="relative h-1.5 rounded-[3px] bg-track">
            <div className="absolute left-0 h-1.5 rounded-[3px] bg-line-strong" style={{ width: width(row.p95_s) }} />
            <div className="absolute left-0 h-1.5 rounded-[3px] bg-primary-500" style={{ width: width(row.p50_s) }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
