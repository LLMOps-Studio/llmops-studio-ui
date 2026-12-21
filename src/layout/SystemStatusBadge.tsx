import { useSystemStatus } from '../api/queries';
import { cn } from '../lib/utils';

/** Gateway and run queue in the header: is the platform ready to run gates? */
export function SystemStatusBadge() {
  const { data } = useSystemStatus();
  if (!data) return null;
  const { gateway, runs, executor } = data;
  const title = `Executor: ${executor}. Gateway providers: ${gateway.providers.join(', ') || 'none'}.`;
  return (
    <div className="hidden items-center gap-3 rounded-lg border border-line px-2.5 py-1 text-xs whitespace-nowrap text-ink-muted 2xl:flex" title={title}>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className={cn('size-2 rounded-full', gateway.reachable ? 'bg-pass' : 'bg-fail')} />
        {gateway.reachable ? `egress ${gateway.egress_mode}` : 'Gateway unreachable'}
      </span>
      <span>
        {runs.running} running · {runs.waiting} waiting
      </span>
    </div>
  );
}
