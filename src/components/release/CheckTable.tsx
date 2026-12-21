import type { GateSummary } from '../../api/types';
import { formatSeconds } from '../../lib/format';
import { Mono, Table, Td, Th, VerdictBadge } from '../ui';
import { IntervalBar } from './IntervalBar';
import { checkRule, metricLabel, rateOf } from './metrics';
import { RateCell } from './RateCell';
import { t } from '../../i18n';

/** The checks of a gate run with the interval of each rate. */
export function CheckTable({ summary }: { summary: GateSummary }) {
  const lowest = Math.min(0.5, ...summary.rates.map((rate) => rate.lower - 0.05));
  return (
    <Table>
      <thead>
        <tr>
          <Th>{t('Check')}</Th>
          <Th>{t('Candidate')}</Th>
          <Th className="w-2/5">{t('95% interval · threshold')}</Th>
          <Th>{t('Observed')}</Th>
          <Th>{t('Result')}</Th>
        </tr>
      </thead>
      <tbody>
        {summary.checks.map((check) => {
          const rate = rateOf(summary, check);
          const pass = check.verdict === 'PASS';
          return (
            <tr key={check.name}>
              <Td>
                <p className="text-ink">{metricLabel(check.name)}</p>
                <p className="text-xs text-ink-muted">{checkRule(check)}</p>
                {check.kind === 'paired' && check.difference !== null && check.difference !== undefined && (
                  <p className="text-xs text-ink-muted">
                    {t('Observed difference')} {(check.difference * 100).toFixed(1)} {t('points')}
                    {check.n_needed ? t(' · about {0} items would decide', check.n_needed) : ''}
                  </p>
                )}
              </Td>
              <Td>
                {check.kind === 'latency' && summary.latency ? (
                  <Mono className="text-ink">{formatSeconds(summary.latency.p95)}</Mono>
                ) : (
                  <RateCell rate={rate} />
                )}
              </Td>
              <Td>
                {check.kind === 'rate' && rate ? (
                  <IntervalBar
                    lower={rate.lower}
                    upper={rate.upper}
                    point={rate.proportion}
                    threshold={check.threshold}
                    pass={pass}
                    min={lowest}
                  />
                ) : null}
              </Td>
              <Td>
                <Mono>{check.observed === null || check.observed === undefined ? '–' : check.observed.toFixed(3)}</Mono>
              </Td>
              <Td>
                <VerdictBadge verdict={check.verdict} />
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
