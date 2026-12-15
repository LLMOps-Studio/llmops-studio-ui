import { useSystemStatus } from '../api/queries';
import { cn } from '../lib/utils';

/** Gateway and run queue in the header: is the platform ready to run gates? */
export function SystemStatusBadge() {
  const { data } = useSystemStatus();
  if (!data) return null;
  const { gateway, runs, executor } = data;
  const title = `Executor: ${executor}. Gateway providers: ${gateway.providers.join(', ') || 'none'}.`;
  return (
    <div className="mr-auto flex items-center gap-3 text-xs text-ink-muted" title={title}>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className={cn('size-2 rounded-full', gateway.reachable ? 'bg-pass' : 'bg-fail')} />
        {gateway.reachable ? `Gateway · egress ${gateway.egress_mode}` : 'Gateway unreachable'}
      </span>
      <span>
        Runs: {runs.running} running · {runs.waiting} waiting
      </span>
    </div>
  );
}
