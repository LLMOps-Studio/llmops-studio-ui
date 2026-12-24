import type { Version } from '../api/types';
import { Card } from '../components/ui';
import { t } from '../i18n';
import { formatDate } from '../lib/format';

/** The last decision on the production version (canvas: Decision note). */
export function DecisionCard({ version }: { version: Version }) {
  const decision = version.decision;
  return (
    <Card className="flex flex-col gap-2 px-5 py-[18px]">
      <h2 className="text-[15px] font-semibold text-strong">{t('Decision note · v')}{version.number}</h2>
      {decision ? (
        <>
          <p className="text-[13px] leading-normal">{decision.reason || t('Moved to {0} without a note.', decision.stage)}</p>
          <span className="text-xs text-ink-muted">
            {decision.by ?? t('unknown')} · {formatDate(decision.at)}
            {decision.override && <span className="ml-2 rounded-full bg-fail-bg px-2 py-0.5 text-[11px] text-fail">{t('admin override')}</span>}
          </span>
        </>
      ) : (
        <p className="text-[13px] text-ink-muted">{t('No stage change yet.')}</p>
      )}
    </Card>
  );
}
