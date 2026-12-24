import { Cloud, HardDrive } from 'lucide-react';
import type { ModelList } from '../api/types';
import { t } from '../i18n';

export type Place = NonNullable<ModelList['details']>[number];

/** Where a model runs: on this installation or at a provider. */
export function ModelPlace({ place }: { place: Place | undefined }) {
  if (!place || (place.local === null && !place.provider)) return null;
  const Icon = place.local ? HardDrive : Cloud;
  const text = place.local ? t('local · no text leaves') : place.local === false ? t('provider · {0}', place.provider ?? '') : place.provider;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
      <Icon aria-hidden className="size-3.5" /> {text}
    </span>
  );
}
