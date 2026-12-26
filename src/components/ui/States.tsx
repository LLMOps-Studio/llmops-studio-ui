import { AlertTriangle, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { ApiError } from '../../api/errors';
import { t } from '../../i18n';
import { LabError } from '../../labs/labApi';

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 p-6 text-sm text-ink-muted">
      <Loader2 aria-hidden className="size-4 animate-spin" /> {label}…
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <p className="text-sm font-medium text-ink-soft">{title}</p>
      {children && <div className="max-w-md text-sm text-ink-muted">{children}</div>}
    </div>
  );
}

export function ErrorState({ error }: { error: unknown }) {
  const message =
    error instanceof ApiError
      ? error.isForbidden
        ? t('You do not have access to this page.')
        : error.message
      : error instanceof LabError
        ? error.message
        : t('Something went wrong. Reload the page.');
  return (
    <div role="alert" className="flex items-center gap-2 rounded-lg border border-fail/30 bg-fail-bg/50 p-4 text-sm text-fail">
      <AlertTriangle aria-hidden className="size-4 shrink-0" /> {message}
    </div>
  );
}
