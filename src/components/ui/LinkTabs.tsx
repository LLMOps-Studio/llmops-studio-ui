import { Link } from 'react-router';
import { cn } from '../../lib/utils';

export interface LinkTab {
  label: string;
  to: string;
  active: boolean;
  count?: number;
}

/** The pages of one area side by side: they look like tabs, each has its own address. */
export function LinkTabs({ label, items }: { label: string; items: LinkTab[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          aria-current={item.active ? 'page' : undefined}
          className={cn('flex min-h-9 items-center rounded-lg px-3.5 text-sm font-semibold transition-colors', item.active ? 'bg-chip text-chip-ink' : 'text-ink-muted hover:text-ink')}
        >
          {item.label}
          {item.count !== undefined && <span className="ml-1.5 text-xs text-link">{item.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
