import type { NodeRun } from '../api/types';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';

type Bag = Record<string, unknown>;
const bag = (value: unknown): Bag => (value && typeof value === 'object' ? (value as Bag) : {});
const count = (value: unknown) => (Array.isArray(value) ? value.length : 0);

/** What a node of a finished run gave, short enough for its card. */
export function nodeResult(run: NodeRun): string | undefined {
  const outputs = run.outputs;
  if (!outputs || run.status !== 'succeeded') return undefined;
  if (outputs.dataset) return t('{0} rows', count(bag(outputs.dataset).items));
  if (outputs.verdict) return String(bag(outputs.verdict).verdict ?? '').replaceAll('_', ' ') || undefined;
  if (outputs.latency) {
    const p95 = bag(outputs.latency).p95;
    return typeof p95 === 'number' ? `p95 ${formatSeconds(p95)}` : undefined;
  }
  const rate = bag(outputs.rate ?? outputs.schema_valid);
  if (typeof rate.proportion === 'number') return `${rate.proportion.toFixed(2)} [${Number(rate.lower).toFixed(2)}, ${Number(rate.upper).toFixed(2)}]`;
  if (outputs.predictions) return t('{0} answers', count(bag(outputs.predictions).rows));
  return undefined;
}
