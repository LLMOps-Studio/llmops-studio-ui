import { Link } from 'react-router';
import type { GateRun } from '../api/types';
import { headlineRate, metricLabel } from '../components/release';
import { Card, IntervalTrack } from '../components/ui';
import { t } from '../i18n';

const TONE = { PASS: 'pass', FAIL: 'fail', NOT_ENOUGH_DATA: 'nd', ERROR: 'fail', STOPPED: 'nd' } as const;

/** The main rate of the newest gate: the band against the limit. */
export function LatestGate({ gate }: { gate: GateRun | undefined }) {
  const rate = headlineRate(gate?.summary ?? null, 'match', 'schema_valid', 'json_valid', 'security_recall');
  const limit = gate?.summary?.checks.find((check) => check.name === rate?.name)?.threshold;
  return (
    <Card className="flex flex-col gap-3.5 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-strong">{t('Latest gate')}</h2>
        {gate && (
          <Link to={`/gates/${gate.id}`} className="text-[13px] text-link hover:underline">
            {t('Gate #')}
            {gate.id}
          </Link>
        )}
      </div>
      {!gate && <p className="text-[13px] text-ink-muted">{t('No gate runs for this version.')}</p>}
      {gate && !rate && <p className="text-[13px] text-ink-muted">{gate.verdict === null ? t('The gate runs.') : t('This gate has no rate.')}</p>}
      {gate && rate && (
        <>
          <span className="text-[13px] text-ink-muted">
            {metricLabel(rate.name)} · n={rate.n}
          </span>
          <IntervalTrack
            lower={rate.lower}
            upper={rate.upper}
            point={rate.proportion}
            threshold={limit}
            tone={TONE[gate.verdict as keyof typeof TONE] ?? 'nd'}
            label={t('interval {0} to {1}', rate.lower.toFixed(2), rate.upper.toFixed(2))}
          />
          <span className="font-mono text-[13px]">
            {rate.proportion.toFixed(2)} [{rate.lower.toFixed(2)}, {rate.upper.toFixed(2)}]{limit !== null && limit !== undefined && ` ${rate.lower >= limit ? '≥' : '<'} ${limit.toFixed(2)}`}
          </span>
        </>
      )}
    </Card>
  );
}
