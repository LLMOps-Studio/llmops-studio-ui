import { FAILED_GATE } from '../../test/fixtures';
import { checkRule, headlineRate, metricLabel, rateOf, thresholdRule } from './metrics';

const summary = FAILED_GATE.summary!;

describe('gate metrics', () => {
  it('names rates, checks and paired comparisons', () => {
    expect(metricLabel('json_valid')).toBe('JSON validity');
    expect(metricLabel('vs_baseline:match')).toBe('Task accuracy vs baseline');
    expect(metricLabel('custom_rate')).toBe('custom rate');
  });

  it('finds the rate of a check, also for a paired check', () => {
    expect(rateOf(summary, summary.checks[1])?.k).toBe(24);
    expect(rateOf(summary, summary.checks[3])?.name).toBe('match');
    expect(rateOf(summary, summary.checks[2])).toBeUndefined();
  });

  it('takes the first headline rate that the gate has', () => {
    expect(headlineRate(summary, 'schema_valid', 'json_valid')?.name).toBe('json_valid');
    expect(headlineRate(null, 'match')).toBeUndefined();
  });

  it('writes rules in words', () => {
    expect(checkRule(summary.checks[1])).toBe('95% lower bound ≥ 70%');
    expect(checkRule(summary.checks[2])).toBe('p95 ≤ 10 s');
    expect(thresholdRule({ min_ci_lower: 0.85 })).toBe('95% lower bound ≥ 85%');
    expect(thresholdRule({ alpha: 0.05 })).toContain('α = 0.05');
    expect(thresholdRule({ margin: 0.05, alpha: 0.05 })).toBe('at most 5 points worse than the baseline at α = 0.05');
    expect(checkRule(summary.checks[3])).toBe('at most 5 points worse (one-sided lower bound)');
  });
});
