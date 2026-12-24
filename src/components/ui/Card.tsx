import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

/** A glass card on the aurora (canvas: radius 16, line border). */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cn('eb-enter rounded-2xl border border-line bg-surface backdrop-blur-sm', className)} />;
}

export function CardHeader({ title, note, actions }: { title: ReactNode; note?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-[18px] py-[13px]">
      <h2 className="text-sm font-semibold text-strong">{title}</h2>
      {note && <span className={cn('text-xs text-ink-muted', actions !== undefined && 'mr-auto')}>{note}</span>}
      {actions}
    </div>
  );
}

/** A small uppercase label over a figure or a section (canvas: 12px, semibold, muted). */
export function Eyebrow({ className, ...rest }: HTMLAttributes<HTMLParagraphElement>) {
  return <p {...rest} className={cn('flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-muted uppercase', className)} />;
}
