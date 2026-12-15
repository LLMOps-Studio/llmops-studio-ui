import type { GateRun } from '../api/types';
import { checkRule, metricLabel } from '../components/release/metrics';
import { formatInterval, formatPercent, formatSeconds } from './format';

/** A gate run as Markdown, for a PR comment or a release note. */
export class GateReport {
  constructor(private readonly gate: GateRun) {}

  get fileName(): string {
    return `gate-${this.gate.id}-${this.gate.version.replaceAll('/', '_')}.md`;
  }

  markdown(): string {
    const { gate } = this;
    const lines = [
      `# Gate run #${gate.id}: ${gate.verdict ?? 'RUNNING'}`,
      '',
      `- Version: \`${gate.version}\``,
      `- Baseline: ${gate.baseline ? `\`${gate.baseline}\`` : 'none'}`,
      `- Suite: \`${gate.suite}\` (hash \`${gate.suite_hash.slice(0, 12)}\`)`,
      `- Started: ${gate.created_at} by ${gate.created_by ?? 'schedule'}`,
      '',
    ];
    const summary = gate.summary;
    if (!summary) return [...lines, 'The run has no figures: it stopped before the gate node.', ''].join('\n');

    lines.push('## Checks', '', '| Check | Rule | Observed | Result |', '|---|---|---|---|');
    for (const check of summary.checks) {
      const observed = check.observed === null || check.observed === undefined ? '–' : check.observed.toFixed(3);
      lines.push(`| ${metricLabel(check.name)} | ${checkRule(check)} | ${observed} | ${check.verdict} |`);
    }
    lines.push('', '## Rates (Wilson 95%)', '', '| Rate | k / n | Estimate | Interval |', '|---|---|---|---|');
    for (const rate of summary.rates) {
      lines.push(
        `| ${metricLabel(rate.name)} | ${rate.k} / ${rate.n} | ${formatPercent(rate.proportion)} | ${formatInterval(rate.lower, rate.upper)} |`,
      );
    }
    if (summary.latency) {
      const { n, p50, p95 } = summary.latency;
      lines.push('', `## Latency`, '', `p50 ${formatSeconds(p50)}, p95 ${formatSeconds(p95)} (n = ${n}).`);
    }
    return [...lines, ''].join('\n');
  }

  download(): void {
    const url = URL.createObjectURL(new Blob([this.markdown()], { type: 'text/markdown' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = this.fileName;
    link.click();
    URL.revokeObjectURL(url);
  }
}
