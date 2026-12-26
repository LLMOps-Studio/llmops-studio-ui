import { Pause, Play } from 'lucide-react';
import { usePauseRun, useResumeRun } from '../api/queries';
import type { Run } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, useToast } from '../components/ui';
import { t } from '../i18n';
import { StopRunButton } from './StopRunButton';

/** Pause or resume, and stop: for a run that has not ended. `name` tells the buttons of a list apart. */
export function RunControls({ runId, project, status, name, stopLabel }: { runId: string; project: string; status: Run['status']; name?: string; stopLabel: string }) {
  const access = useAccess();
  const toast = useToast();
  const pause = usePauseRun();
  const resume = useResumeRun();
  if (!access?.canIn('run.stop', access.teamOf(project), project)) return null;
  const onError = (error: Error) => toast(error.message, 'error');
  const label = (text: string) => (name ? `${text}: ${name}` : undefined);
  return (
    <>
      {status === 'paused' ? (
        <Button
          size="sm"
          variant="primary"
          className="min-h-9"
          aria-label={label(t('Resume'))}
          title={t('The same run goes on. It keeps its answers and asks only for the rest.')}
          busy={resume.isPending}
          onClick={() => resume.mutate(runId, { onError })}
        >
          <Play aria-hidden className="size-3.5" /> {t('Resume')}
        </Button>
      ) : (
        <Button
          size="sm"
          className="min-h-9"
          aria-label={label(t('Pause'))}
          title={t('The answers stay. You can resume this run later.')}
          busy={pause.isPending}
          onClick={() => pause.mutate(runId, { onSuccess: () => toast(t('Paused. Its answers stay.'), 'success'), onError })}
        >
          <Pause aria-hidden className="size-3.5" /> {t('Pause')}
        </Button>
      )}
      <StopRunButton runId={runId} project={project} label={stopLabel} />
    </>
  );
}
