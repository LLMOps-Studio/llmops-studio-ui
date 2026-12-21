import { Link } from 'react-router';
import type { GateRun } from '../../api/types';
import { formatAgo } from '../../lib/format';
import { VerdictBadge } from '../ui';
import { t } from '../../i18n';

/** The verdict of a gate run, linked to its page. */
export function GateLink({ gate }: { gate: GateRun | null | undefined }) {
  if (!gate) return <span className="text-ink-muted">{t('no gate yet')}</span>;
  return (
    <Link to={`/gates/${gate.id}`} className="inline-flex flex-col gap-0.5 hover:opacity-80">
      <VerdictBadge verdict={gate.verdict} />
      <span className="text-[11px] text-ink-muted">
        #{gate.id} · {formatAgo(gate.created_at)}
      </span>
    </Link>
  );
}
