import { Play } from 'lucide-react';
import { useContinueRun } from '../api/queries';
import { useAccess } from '../auth/session';
import { Button, useToast } from '../components/ui';
import { t } from '../i18n';

/** Starts a new run with the answers of one that stopped or failed: only the missing rows ask the model. */
export function ContinueRunButton({ runId, project, onContinue }: { runId: string; project: string; onContinue: (runId: string) => void }) {
  const access = useAccess();
  const toast = useToast();
  const resume = useContinueRun();
  if (!access?.canIn('run.create', access.teamOf(project), project)) return null;
  const click = () =>
    resume.mutate(runId, {
      onSuccess: (accepted) => onContinue(accepted.run_id),
      onError: (error) => toast(error.message, 'error'),
    });
  return (
    <Button variant="primary" className="min-h-[38px]" busy={resume.isPending} onClick={click} title={t('Keeps the answers it has and asks only for the rest.')}>
      <Play aria-hidden className="size-4" /> {t('Continue in a new run')}
    </Button>
  );
}
