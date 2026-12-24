import { cn } from '../../lib/utils';

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** The sections of one page. The page keeps the chosen one in its address. */
export function Tabs<T extends string>({ label, items, value, onChange, pills = false }: { label: string; items: TabItem<T>[]; value: T; onChange: (value: T) => void; pills?: boolean }) {
  const move = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = (index + step + items.length) % items.length;
    onChange(items[next].value);
    (event.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className={cn('flex flex-wrap', pills ? 'gap-1.5 border-b border-line pb-2.5' : 'gap-1')}>
      {items.map((item, index) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={item.value === value}
          tabIndex={item.value === value ? 0 : -1}
          onClick={() => onChange(item.value)}
          onKeyDown={(event) => move(event, index)}
          className={cn(
            'min-h-9 px-3.5 font-semibold transition-colors',
            pills ? 'rounded-full border text-[13px]' : 'rounded-lg text-sm',
            item.value === value ? 'bg-chip text-chip-ink' : pills ? 'text-ink-soft' : 'text-ink-muted hover:text-ink',
            pills && (item.value === value ? 'border-line-strong' : 'border-line hover:border-line-strong'),
          )}
        >
          {item.label}
          {item.count !== undefined && <span className="ml-1.5 text-xs text-link">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}
