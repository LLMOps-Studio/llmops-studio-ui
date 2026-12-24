import type { Stage } from '../api/types';
import { t } from '../i18n';

export interface StageMove {
  to: Stage;
  label: string;
  permission: string;
}

/** The stage moves that the API allows (RegistryService.TRANSITIONS). */
export const STAGE_MOVES: Record<Stage, StageMove[]> = {
  dev: [
    { to: 'candidate', label: t('Make candidate'), permission: 'version.stage_candidate' },
    { to: 'retired', label: t('Retire'), permission: 'version.retire' },
  ],
  candidate: [
    { to: 'production', label: t('Promote to production'), permission: 'version.promote' },
    { to: 'dev', label: t('Back to dev'), permission: 'version.stage_candidate' },
    { to: 'retired', label: t('Retire'), permission: 'version.retire' },
  ],
  production: [{ to: 'retired', label: t('Retire'), permission: 'version.retire' }],
  retired: [],
};
