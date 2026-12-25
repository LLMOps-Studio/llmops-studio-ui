import type { Suite } from '../api/types';
import { metricLabel } from '../components/release/metrics';
import { t } from '../i18n';

export type LimitWord = '' | 'new' | 'stricter' | 'looser' | 'removed';

export interface Limit {
  id: string;
  name: string;
  /** Undefined: the check is not in the draft. */
  value: number | undefined;
  before: number | undefined;
  word: LimitWord;
}

const RATES = ['json_valid', 'schema_valid', 'enum_valid', 'match', 'determinism', 'security_recall', 'finding_precision'] as const;
type Rate = (typeof RATES)[number];

/** The limits of an own gate beside those of the gate it comes from. */
export class Limits {
  static readonly TIME = 'latency';
  static readonly MARGIN = 'vs_baseline';

  static of(suite: Suite, base: Suite | null | undefined): Limit[] {
    const ids = [...RATES, Limits.TIME, Limits.MARGIN, 'judge', 'service'];
    return ids.flatMap((id) => {
      const value = Limits.read(suite, id);
      const before = base ? Limits.read(base, id) : undefined;
      if (value === undefined && before === undefined) return [];
      return [{ id, name: Limits.label(id, suite), value, before, word: Limits.word(id, value, before) }];
    });
  }

  /** The suite with one limit changed; undefined takes the check out. */
  static with(suite: Suite, id: string, value: number | undefined): Suite {
    if (id === 'judge') return { ...suite, judge: value === undefined || !suite.judge ? null : { ...suite.judge, min_ci_lower: value } };
    if (id === 'service') return { ...suite, service: value === undefined || !suite.service ? null : { ...suite.service, min_ci_lower: value } };
    const check = value === undefined ? null : id === Limits.TIME ? { p95_max_s: value } : id === Limits.MARGIN ? { ...suite.checks.vs_baseline, margin: value } : { min_ci_lower: value };
    return { ...suite, checks: { ...suite.checks, [id]: check } };
  }

  /** One step stricter or looser, inside the values that make sense. */
  static step(id: string, value: number, by: 1 | -1): number {
    if (id === Limits.TIME) return Math.max(1, Math.min(300, Math.round(value) + by));
    if (id === Limits.MARGIN) return Math.max(0, Math.min(0.5, Math.round((value + by * 0.01) * 100) / 100));
    return Math.max(0.5, Math.min(0.99, Math.round((value + by * 0.05) * 100) / 100));
  }

  static show(id: string, value: number): string {
    if (id === Limits.TIME) return `≤ ${value} s`;
    return id === Limits.MARGIN ? `≤ ${value.toFixed(2)}` : `≥ ${value.toFixed(2)}`;
  }

  private static read(suite: Suite, id: string): number | undefined {
    if (id === 'judge') return suite.judge?.min_ci_lower;
    if (id === 'service') return suite.service?.min_ci_lower;
    if (id === Limits.TIME) return suite.checks.latency?.p95_max_s;
    if (id === Limits.MARGIN) return suite.checks.vs_baseline ? (suite.checks.vs_baseline.margin ?? 0) : undefined;
    return suite.checks[id as Rate]?.min_ci_lower;
  }

  private static label(id: string, suite: Suite): string {
    if (id === 'judge') return suite.judge ? t('Judge {0}', suite.judge.model) : t('Judge');
    if (id === 'service') return suite.service ? t('Own service {0}', suite.service.name) : t('Own service');
    return metricLabel(id);
  }

  private static word(id: string, value: number | undefined, before: number | undefined): LimitWord {
    if (before === undefined) return 'new';
    if (value === undefined) return 'removed';
    if (Math.abs(value - before) < 0.0001) return '';
    const lowerIsStricter = id === Limits.TIME || id === Limits.MARGIN;
    return value > before !== lowerIsStricter ? 'stricter' : 'looser';
  }
}
