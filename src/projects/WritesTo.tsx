import { Layers } from 'lucide-react';
import { useWriteProject } from './ProjectContext';
import { t } from '../i18n';

/** The project that a form saves to, so nothing is saved in the wrong one. */
export function WritesTo() {
  const project = useWriteProject();
  if (!project) return null;
  return (
    <span className="flex items-center gap-1.5 text-xs text-ink-muted">
      <Layers aria-hidden className="size-3.5" />
      {t('Saves to')} <span className="font-medium text-ink-soft">{project.name}</span>
    </span>
  );
}
