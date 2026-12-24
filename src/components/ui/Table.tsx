import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

/** Rows with a line between them; `pills` draws each row as a card of its own. */
export function Table({ className, pills = false, ...rest }: HTMLAttributes<HTMLTableElement> & { pills?: boolean }) {
  return (
    <div className={cn('overflow-x-auto', pills && 'px-3 pb-2')}>
      <table {...rest} className={cn('w-full text-[13px]', pills ? 'eb-rows' : 'eb-lines', className)} />
    </div>
  );
}

export function Th({ className, ...rest }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      {...rest}
      className={cn('px-3 py-2 text-left text-xs font-normal whitespace-nowrap text-ink-muted', className)}
    />
  );
}

export function Td({ className, ...rest }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td {...rest} className={cn('px-3 py-2 align-middle text-ink-soft', className)} />;
}

export function Mono({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span {...rest} className={cn('font-mono text-[13px]', className)} />;
}
