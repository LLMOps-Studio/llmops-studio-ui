import type { Version } from '../api/types';
import { VerdictBadge } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

const SHOWN = 4;

/** The newest versions as one row of choices; the rest are in the Versions tab. */
export function VersionPicker({ versions, selected, onChoose }: { versions: Version[]; selected: number; onChoose: (number: number) => void }) {
  const newest = versions.slice(0, SHOWN);
  const chosen = versions.find((version) => version.number === selected);
  const shown = chosen && !newest.includes(chosen) ? [...newest.slice(0, SHOWN - 1), chosen] : newest;
  return (
    <div role="radiogroup" aria-label={t('Version')} className="flex flex-wrap gap-1.5 rounded-xl border border-line bg-surface p-1">
      {shown.map((version) => (
        <button
          key={version.number}
          type="button"
          role="radio"
          aria-checked={version.number === selected}
          onClick={() => onChoose(version.number)}
          className={cn('flex min-h-9 items-center gap-2 rounded-lg px-3 text-[13px] transition-colors', version.number === selected ? 'bg-chip text-chip-ink' : 'text-ink-muted hover:text-ink')}
        >
          <span className="font-semibold">v{version.number}</span>
          {version.last_gate && <VerdictBadge verdict={version.last_gate} />}
        </button>
      ))}
    </div>
  );
}
