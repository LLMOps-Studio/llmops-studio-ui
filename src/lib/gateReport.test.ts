import { FAILED_GATE } from '../test/fixtures';
import { formatAgo, formatSeconds, suiteName } from './format';
import { GateReport } from './gateReport';

describe('gate report', () => {
  it('lists the checks and rates of the run as Markdown', () => {
    const markdown = new GateReport(FAILED_GATE).markdown();
    expect(markdown).toContain('# Gate run #7: FAIL');
    expect(markdown).toContain('| Task accuracy | 95% lower bound ≥ 70% | 0.446 | FAIL |');
    expect(markdown).toContain('| Task accuracy | 24 / 40 | 60.0% | [44.6, 73.7] |');
    expect(markdown).toContain('p50 0.61 s, p95 1.71 s (n = 40)');
  });

  it('says why a run has no figures', () => {
    const markdown = new GateReport({ ...FAILED_GATE, verdict: 'ERROR', summary: null }).markdown();
    expect(markdown).toContain('stopped before the gate node');
  });
});

describe('formatting', () => {
  it('formats durations, relative times and suite names', () => {
    expect(formatSeconds(0.613)).toBe('0.61 s');
    expect(formatSeconds(372)).toBe('6 m 12 s');
    expect(formatAgo('2026-12-05T10:00:00Z', Date.parse('2026-12-05T10:05:00Z'))).toBe('5 minutes ago');
    expect(suiteName('extraction@1')).toBe('extraction');
  });
});
