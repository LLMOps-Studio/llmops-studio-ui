import { ModelPlace, useModelPlace } from './ModelPlace';
import type { Version } from '../api/types';
import { Card, Mono, VerdictBadge } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';

/** Every version of the agent; a click selects it. */
export function VersionList({ versions, selected, onChoose }: { versions: Version[]; selected: number; onChoose: (number: number) => void }) {
  return (
    <Card className="p-5">
      <ul aria-label={t('Versions')} className="flex flex-col gap-2">
        {versions.map((version) => (
          <li key={version.number}>
            <button
              type="button"
              onClick={() => onChoose(version.number)}
              aria-current={version.number === selected || undefined}
              className={cn(
                'flex w-full flex-wrap items-center gap-3 rounded-xl border bg-well px-4 py-3 text-left text-sm transition-colors',
                version.number === selected ? 'border-primary-500' : 'border-line hover:border-line-strong',
              )}
            >
              <Mono className="w-8 font-semibold text-strong">v{version.number}</Mono>
              <span className="flex min-w-48 flex-1 flex-col gap-0.5">
                <span className="flex min-w-0 items-center gap-1.5 text-[13px]">
                  <VersionPlace version={version} />
                  <span className="truncate">
                    {version.spec.model} · {version.spec.prompt.name}@{version.spec.prompt.version ?? '1'}
                  </span>
                </span>
                <span className="text-xs text-ink-muted">
                  {formatAgo(version.created_at)} · {version.created_by ?? t('unknown')} · <Mono className="text-xs">{version.content_hash.slice(0, 7)}</Mono>
                </span>
              </span>
              {version.last_gate ? <VerdictBadge verdict={version.last_gate} /> : <span className="text-xs text-ink-muted">{t('no gate')}</span>}
              <span className="min-w-[84px] text-[13px] text-ink-muted">{t(version.stage)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function VersionPlace({ version }: { version: Version }) {
  return <ModelPlace bare place={useModelPlace(version.spec.model)} />;
}
