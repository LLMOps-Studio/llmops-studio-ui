import { Gauge } from 'lucide-react';
import { Link } from 'react-router';
import { useProjectQuota } from '../api/queries';
import type { ProjectQuota } from '../api/types';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { useSelectedProject } from './ProjectContext';

interface Allowance {
  text: string;
  /** The part that is left, 0 to 1; null without a limit. */
  left: number | null;
}

/** What a project may still use today. With two limits, the one that ends first. */
export function allowanceOf(quota: ProjectQuota): Allowance {
  const limits: Allowance[] = [];
  const add = (used: number, limit: number | null | undefined, say: (left: string) => string) => {
    if (limit === null || limit === undefined) return;
    const rest = Math.max(0, limit - used);
    limits.push({ text: say(rest.toLocaleString()), left: limit > 0 ? rest / limit : 0 });
  };
  add(quota.tokens_today, quota.tokens_per_day, (left) => t('{0} tokens left', left));
  add(quota.requests_today, quota.requests_per_day, (left) => t('{0} requests left', left));
  return limits.sort((a, b) => a.left! - b.left!)[0] ?? { text: t('{0} tokens used', quota.tokens_today.toLocaleString()), left: null };
}

function detailOf(quota: ProjectQuota): string {
  const line = (name: string, used: number, limit: number | null | undefined) =>
    limit === null || limit === undefined ? t('{0}: {1} used, no limit', name, used.toLocaleString()) : t('{0}: {1} of {2} used', name, used.toLocaleString(), limit.toLocaleString());
  return [line(t('Tokens'), quota.tokens_today, quota.tokens_per_day), line(t('Model requests'), quota.requests_today, quota.requests_per_day), t('Resets at 00:00 UTC.')].join('\n');
}

/**
 * The tokens that a project may still use today, wherever a model is about to
 * work. A wide top bar (`everywhere`) shows the selected project already, so
 * there a page shows only another project.
 */
export function TokensLeft({ project, everywhere = false, className }: { project: string | null | undefined; everywhere?: boolean; className?: string }) {
  const selected = useSelectedProject();
  const quota = useProjectQuota(project ?? '', true);
  if (!project || !quota.data) return null;
  const { text, left } = allowanceOf(quota.data);
  const tone = left === null ? 'bg-ink-muted' : left <= 0 ? 'bg-fail-bar' : left <= 0.1 ? 'bg-primary-500' : 'bg-pass-bar';
  return (
    <Link
      to={`/projects?project=${encodeURIComponent(project)}`}
      title={detailOf(quota.data)}
      className={cn('inline-flex min-h-9 flex-col justify-center gap-1 text-xs whitespace-nowrap transition-colors hover:text-link', left !== null && left <= 0 ? 'font-semibold text-fail' : 'text-ink', !everywhere && project === selected && 'min-[1440px]:hidden', className)}
    >
      <span className="flex items-center gap-1.5">
        <Gauge aria-hidden className="size-4 shrink-0" /> {text}
        {left === null && <span className="text-ink-muted">{t('· no limit')}</span>}
      </span>
      {left !== null && (
        <span aria-hidden className="block h-1 w-full overflow-hidden rounded bg-track">
          <span className={cn('block h-full rounded', tone)} style={{ width: `${left * 100}%` }} />
        </span>
      )}
    </Link>
  );
}
