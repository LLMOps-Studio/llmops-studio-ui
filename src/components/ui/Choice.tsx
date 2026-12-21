import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface ChoiceOption<T extends string> {
  value: T;
  label: ReactNode;
}

/** Filter chips: round buttons; the chosen one is filled. */
export function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: ChoiceOption<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-8 rounded-2xl border border-line-strong px-3 text-xs transition-colors',
            value === option.value ? 'bg-chip font-semibold text-chip-ink' : 'text-ink-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Tabs in a pill (canvas: gate runs, observability window). */
export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: ChoiceOption<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 rounded-[10px] border border-line bg-surface p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-[34px] rounded-lg px-3.5 text-[13px] font-semibold transition-colors',
            value === option.value ? 'bg-chip text-chip-ink' : 'text-ink-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
