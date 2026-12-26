import type { CheckSummary, GateSummary, RateSummary } from '../../api/types';
import { t } from '../../i18n';

/** Display names of the rates and checks that suites produce. */
const LABELS: Record<string, string> = {
  json_valid: t('JSON validity'),
  schema_valid: t('Schema compliance'),
  enum_valid: t('Enum compliance'),
  match: t('Task accuracy'),
  determinism: t('Determinism'),
  security_recall: t('Security recall'),
  finding_precision: t('Finding precision'),
  faithfulness: t('Faithfulness'),
  judge: t('Judge says good'),
  service: t('Own service says good'),
  latency_p95: t('Latency p95'),
  latency: t('Latency'),
  vs_baseline: t('Non-inferiority vs baseline'),
};

export function metricLabel(name: string): string {
  if (name.startsWith('vs_baseline:')) return t('{0} vs baseline', metricLabel(name.slice('vs_baseline:'.length)));
  return LABELS[name] ?? name.replaceAll('_', ' ');
}

/** The rate a check is about: rate checks share the name of their rate. */
export function rateOf(summary: GateSummary, check: CheckSummary): RateSummary | undefined {
  const name = check.kind === 'paired' ? check.name.split(':')[1] : check.name;
  return summary.rates.find((rate) => rate.name === name);
}

/** The headline rate of a gate for list views: schema compliance first. */
export function headlineRate(summary: GateSummary | null | undefined, ...names: string[]): RateSummary | undefined {
  for (const name of names) {
    const rate = summary?.rates.find((item) => item.name === name);
    if (rate) return rate;
  }
  return undefined;
}

/** The rule of a check in words, from its kind and threshold. */
export function checkRule(check: CheckSummary): string {
  if (check.threshold === null || check.threshold === undefined) return '';
  switch (check.kind) {
    case 'rate':
      return t('95% lower bound ≥ {0}%', (check.threshold * 100).toFixed(0));
    case 'latency':
      return `p95 ≤ ${check.threshold} s`;
    case 'paired':
      return t('at most {0} points worse (one-sided lower bound)', Math.abs(check.threshold * 100).toFixed(0));
    default:
      return t('threshold {0}', check.threshold);
  }
}

/** A threshold of a suite file in words, e.g. {min_ci_lower: 0.7}. */
export function thresholdRule(threshold: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof threshold.min_ci_lower === 'number') parts.push(t('95% lower bound ≥ {0}%', (threshold.min_ci_lower * 100).toFixed(0)));
  if (typeof threshold.p95_max_s === 'number') parts.push(`p95 ≤ ${threshold.p95_max_s} s`);
  if (typeof threshold.margin === 'number') {
    const alpha = typeof threshold.alpha === 'number' ? threshold.alpha : 0.05;
    parts.push(t('at most {0} points worse than the baseline at α = {1}', (threshold.margin * 100).toFixed(0), alpha));
  } else if (typeof threshold.alpha === 'number') parts.push(t('not worse at α = {0}', threshold.alpha));
  return parts.join(' · ') || JSON.stringify(threshold);
}
