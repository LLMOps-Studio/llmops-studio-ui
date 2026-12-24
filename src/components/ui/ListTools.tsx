import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { t } from '../../i18n';
import { Button } from './Button';

/** A search box above a list. */
export function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="relative block w-full sm:w-64">
      <span className="sr-only">{label}</span>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-lg border border-line-strong bg-canvas pr-3 pl-9 text-sm text-ink placeholder:text-ink-muted/70 focus:border-primary-400 focus:outline-none"
      />
    </label>
  );
}

/** Previous and next page of a list. Nothing when one page holds it all. */
export function Pager({ offset, limit, total, onChange }: { offset: number; limit: number; total: number; onChange: (offset: number) => void }) {
  if (total <= limit && offset === 0) return null;
  return (
    <nav aria-label={t('Pages')} className="flex items-center justify-end gap-2 text-[13px] text-ink-muted">
      <span role="status">{t('{0}–{1} of {2}', Math.min(offset + 1, total), Math.min(offset + limit, total), total)}</span>
      <Button size="sm" aria-label={t('Previous page')} disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>
        <ChevronLeft aria-hidden className="size-4" />
      </Button>
      <Button size="sm" aria-label={t('Next page')} disabled={offset + limit >= total} onClick={() => onChange(offset + limit)}>
        <ChevronRight aria-hidden className="size-4" />
      </Button>
    </nav>
  );
}
