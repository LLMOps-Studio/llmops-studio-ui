import type { RunUsage } from '../api/types';
import { usageLine } from '../components/release';
import { Link } from 'react-router';
import type { RunProgress } from '../api/runEvents';
import { Mono } from '../components/ui';
import { cn } from '../lib/utils';
import { t } from '../i18n';

const TONE: Record<string, string> = { succeeded: 'text-pass', failed: 'text-fail', running: 'text-run', skipped: 'text-ink-muted' };

/** The live events of the run on the canvas. */
export function RunLog({ runId, progress, usage }: { runId: string; progress: RunProgress; usage?: RunUsage | null }) {
  return (
    <section className="h-40 shrink-0 overflow-y-auto border-t border-line bg-surface px-4 py-2" aria-label={t('Run events')}>
      <p className="mb-1 flex items-center gap-2 text-xs font-medium text-ink-soft">
        {t('Run')} <Mono className="text-xs">{runId.slice(0, 12)}</Mono>
        <span className={progress.finished ? 'text-ink-muted' : 'text-run'}>{progress.finished ? t('finished') : t('live events (SSE)')}</span>
        {progress.lost && <span className="text-warn">{t('connection lost: reload the page')}</span>}
        {usage && <span className="font-normal text-ink-muted">{usageLine(usage)}</span>}
        <Link to={`/studio?run=${runId}`} className="ml-auto text-ink-muted hover:text-ink">
          {t('Link to this run')}
        </Link>
      </p>
      <ol className="space-y-0.5 font-mono text-[11px]">
        {progress.log.map((event, index) => (
          <li key={`${event.at}-${index}`} className="flex gap-3">
            <span className="text-ink-muted">{new Date(event.at).toLocaleTimeString()}</span>
            <span className="text-ink-soft">{event.node_id}</span>
            <span className={cn(TONE[event.status] ?? 'text-ink-muted')}>{event.kind.replace('node_', '')} · {event.status}</span>
          </li>
        ))}
        {progress.log.length === 0 && (
          <li className="text-ink-muted">{progress.finished ? t('The run has ended. The node status comes from its record.') : t('Waiting for events…')}</li>
        )}
      </ol>
    </section>
  );
}
