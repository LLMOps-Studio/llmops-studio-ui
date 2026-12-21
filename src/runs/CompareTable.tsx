import type { MetricPair, MetricValue } from '../api/types';
import { Mono, Table, Td, Th } from '../components/ui';
import { cn } from '../lib/utils';
import { t } from '../i18n';

/** Higher is better unless the metric is a time; used for the colour of the change. */
function lowerIsBetter(metric: string): boolean {
  return /( s|_s|latency|seconds)$/.test(metric) || metric.includes(' p50') || metric.includes(' p95');
}

function formatValue(value: MetricValue | null | undefined): string {
  if (!value) return '—';
  if (value.text) return value.text;
  if (value.value === null || value.value === undefined) return '—';
  const number = Number.isInteger(value.value) ? String(value.value) : value.value.toFixed(3);
  const interval =
    value.lower !== null && value.lower !== undefined && value.upper !== null && value.upper !== undefined
      ? ` [${value.lower.toFixed(3)}, ${value.upper.toFixed(3)}]`
      : '';
  const n = value.n !== null && value.n !== undefined ? ` · n = ${value.n}` : '';
  return `${number}${interval}${n}`;
}

function change(pair: MetricPair): { text: string; tone: 'better' | 'worse' | 'same' | 'none' } {
  const a = pair.a?.value;
  const b = pair.b?.value;
  if (pair.a?.text || pair.b?.text) {
    return pair.a?.text === pair.b?.text ? { text: t('same'), tone: 'same' } : { text: t('changed'), tone: 'none' };
  }
  if (a === null || a === undefined || b === null || b === undefined) return { text: '', tone: 'none' };
  const delta = b - a;
  if (delta === 0) return { text: '0', tone: 'same' };
  const better = lowerIsBetter(pair.metric) ? delta < 0 : delta > 0;
  return { text: `${delta > 0 ? '+' : ''}${Number.isInteger(delta) ? delta : delta.toFixed(3)}`, tone: better ? 'better' : 'worse' };
}

/**
 * Metrics of two runs side by side, with the change from A to B. The colour
 * shows the direction only: check the intervals and n before you decide.
 */
export function CompareTable({ metrics, labelA, labelB }: { metrics: MetricPair[]; labelA: string; labelB: string }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>{t('Node')}</Th>
          <Th>{t('Metric')}</Th>
          <Th>{labelA}</Th>
          <Th>{labelB}</Th>
          <Th>{t('Change')}</Th>
        </tr>
      </thead>
      <tbody>
        {metrics.map((pair) => {
          const delta = change(pair);
          return (
            <tr key={`${pair.node_id}/${pair.metric}`}>
              <Td>
                <Mono>{pair.node_id}</Mono>
              </Td>
              <Td>{pair.metric}</Td>
              <Td className="font-mono text-xs">{formatValue(pair.a)}</Td>
              <Td className="font-mono text-xs">{formatValue(pair.b)}</Td>
              <Td
                className={cn(
                  'font-mono text-xs',
                  delta.tone === 'better' && 'text-pass',
                  delta.tone === 'worse' && 'text-fail',
                  delta.tone === 'same' && 'text-ink-muted',
                )}
              >
                {delta.text}
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
