import { useRunQueue } from '../api/queries';
import { t } from '../i18n';

/** "Queued, place N": shown while the run waits for a free place. */
export function QueuePlace({ runId }: { runId: string | null | undefined }) {
  const queue = useRunQueue();
  const place = queue.data?.find((run) => run.run_id === runId)?.position;
  if (!runId || place === undefined) return null;
  return <span className="text-xs text-ink-muted">{t('Queued, place')} {place}</span>;
}
