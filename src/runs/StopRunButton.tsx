import { Square } from 'lucide-react';
import { useStopRun } from '../api/queries';
import { useAccess } from '../auth/session';
import { Button, useToast } from '../components/ui';
import { t } from '../i18n';

/** Stops a queued or running run, for users who can start one. */
export function StopRunButton({ runId, project, label }: { runId: string; project: string; label: string }) {
  const access = useAccess();
  const toast = useToast();
  const stop = useStopRun();
  if (!access?.canIn('run.stop', access.teamOf(project), project)) return null;
  const click = () =>
    stop.mutate(runId, {
      onSuccess: () => toast(t('Stopped. Its place in the queue is free.'), 'success'),
      onError: (error) => toast(error.message, 'error'),
    });
  return (
    <Button size="sm" variant="danger" className="min-h-9" busy={stop.isPending} onClick={click} aria-label={label}>
      <Square aria-hidden className="size-3.5" /> {t('Stop')}
    </Button>
  );
}
