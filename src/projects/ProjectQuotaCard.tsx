import { useState, type FormEvent } from 'react';
import { useProjectQuota, useSetProjectQuota } from '../api/queries';
import type { Project, ProjectQuota } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, Spinner, TextField, useToast } from '../components/ui';
import { t } from '../i18n';

/**
 * Model use of the project today (UTC) and its daily limits. Over a limit,
 * new runs, gates and lab calls of the project get 429 until 00:00 UTC.
 * Only a platform admin sets the limits.
 */
export function ProjectQuotaCard({ project }: { project: Project }) {
  const quota = useProjectQuota(project.slug);
  return (
    <Card>
      <CardHeader title={t('Daily model use')} actions={<p className="text-xs text-ink-muted">{t('Resets at 00:00 UTC.')}</p>} />
      {quota.error ? <ErrorState error={quota.error} /> : quota.isPending ? <Spinner /> : <QuotaBody key={`${quota.data.requests_per_day}/${quota.data.tokens_per_day}`} project={project} quota={quota.data} />}
    </Card>
  );
}

function QuotaBody({ project, quota }: { project: Project; quota: ProjectQuota }) {
  const canSet = useAccess()?.canAdmin('platform.admin') ?? false;
  const save = useSetProjectQuota(project.slug);
  const toast = useToast();
  const [requests, setRequests] = useState(quota.requests_per_day?.toString() ?? '');
  const [tokens, setTokens] = useState(quota.tokens_per_day?.toString() ?? '');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { requests_per_day: requests.trim() ? Number(requests) : null, tokens_per_day: tokens.trim() ? Number(tokens) : null },
      { onSuccess: () => toast(t('Limits saved.'), 'success'), onError: (error) => toast(error.message, 'error') },
    );
  };

  return (
    <div className="space-y-4 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <UsageLine label={t('Model requests')} used={quota.requests_today} limit={quota.requests_per_day} />
        <UsageLine label={t('Tokens')} used={quota.tokens_today} limit={quota.tokens_per_day} />
      </div>
      {canSet && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
          <TextField label={t('Requests a day')} type="number" min={0} placeholder={t('no limit')} value={requests} onChange={(event) => setRequests(event.target.value)} />
          <TextField label={t('Tokens a day')} type="number" min={0} placeholder={t('no limit')} value={tokens} onChange={(event) => setTokens(event.target.value)} />
          <Button type="submit" size="sm" variant="primary" busy={save.isPending}>
            {t('Save limits')}
          </Button>
        </form>
      )}
    </div>
  );
}

function UsageLine({ label, used, limit }: { label: string; used: number; limit: number | null | undefined }) {
  const share = limit ? Math.min(1, used / limit) : 0;
  return (
    <div>
      <p className="text-sm text-ink">
        {label}: {used.toLocaleString()} {limit != null ? t('of {0}', limit.toLocaleString()) : t('(no limit)')}
      </p>
      {limit != null && (
        <div className="mt-1 h-1.5 rounded bg-raised" role="meter" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={limit}>
          <div className={share >= 1 ? 'h-full rounded bg-fail' : 'h-full rounded bg-primary-400'} style={{ width: `${share * 100}%` }} />
        </div>
      )}
    </div>
  );
}
