import { cn } from '../../lib/utils';

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** The sections of one page. The page keeps the chosen one in its address. */
export function Tabs<T extends string>({ label, items, value, onChange }: { label: string; items: TabItem<T>[]; value: T; onChange: (value: T) => void }) {
  const move = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = (index + step + items.length) % items.length;
    onChange(items[next].value);
    (event.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1.5 border-b border-line pb-2.5">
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
            'min-h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-colors',
            item.value === value ? 'border-line-strong bg-chip text-chip-ink' : 'border-line text-ink-soft hover:border-line-strong',
          )}
        >
          {item.label}
          {item.count !== undefined && <span className="ml-1.5 font-medium text-ink-muted">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}
