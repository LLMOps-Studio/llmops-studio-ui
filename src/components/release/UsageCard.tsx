import { ModelName } from '../../agent/ModelPlace';
import type { LatencySummary, RunUsage } from '../../api/types';
import { formatSeconds } from '../../lib/format';
import { Card, CardHeader, Mono, Table, Td, Th } from '../ui';
import { t } from '../../i18n';

const tokens = new Intl.NumberFormat('en-US');

/** A cost with enough digits for small amounts (prices per 1M tokens). */
export function formatCost(cost: number): string {
  return cost >= 1 ? cost.toFixed(2) : cost.toPrecision(2);
}

/** One line for a run: tokens in and out, and the cost when a price is set. */
export function usageLine(usage: RunUsage): string {
  const parts = [`${tokens.format(usage.prompt_tokens)} tokens in`, `${tokens.format(usage.completion_tokens)} out`];
  if (usage.cost != null) parts.push(`cost ${formatCost(usage.cost)}`);
  return parts.join(' · ');
}

/** Speed of the candidate and the tokens of each model of a gate run. */
export function UsageCard({ latency, usage }: { latency?: LatencySummary | null; usage?: RunUsage | null }) {
  if (!latency && !usage) return null;
  return (
    <Card>
      <CardHeader
        title={t('Speed and tokens')}
        actions={<p className="text-xs text-ink-muted">{t('Times are with the provider only: the gateway leaves out its queue and retry waits.')}</p>}
      />
      {latency && (
        <dl className="grid grid-cols-2 gap-4 px-4 py-3 text-sm sm:grid-cols-4">
          <Figure label={t('Latency p50 / p95 (n={0})', latency.n)} value={`${formatSeconds(latency.p50)} / ${formatSeconds(latency.p95)}`} />
          <Figure
            label={t('Time to first token p50 / p95 (n={0})', latency.ttft_n)}
            value={latency.ttft_p50 != null && latency.ttft_p95 != null ? `${formatSeconds(latency.ttft_p50)} / ${formatSeconds(latency.ttft_p95)}` : '—'}
          />
          <Figure label={t('Output tokens per second')} value={latency.tokens_per_s != null ? latency.tokens_per_s.toFixed(1) : '—'} />
          <Figure label={t('Cost')} value={usage?.cost != null ? formatCost(usage.cost) : 'no price set'} />
        </dl>
      )}
      {usage && (
        <Table>
          <thead>
            <tr>
              <Th>{t('Model')}</Th>
              <Th>{t('Provider')}</Th>
              <Th>{t('Calls')}</Th>
              <Th>{t('Tokens in')}</Th>
              <Th>{t('Tokens out')}</Th>
              <Th>{t('Cost')}</Th>
            </tr>
          </thead>
          <tbody>
            {usage.models.map((model) => (
              <tr key={model.model}>
                <Td>
                  <ModelName name={model.model} />
                </Td>
                <Td>{model.provider || '—'}</Td>
                <Td>{tokens.format(model.calls)}</Td>
                <Td>{tokens.format(model.prompt_tokens)}</Td>
                <Td>{tokens.format(model.completion_tokens)}</Td>
                <Td>{model.cost != null ? formatCost(model.cost) : '—'}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 font-mono text-ink">{value}</dd>
    </div>
  );
}
