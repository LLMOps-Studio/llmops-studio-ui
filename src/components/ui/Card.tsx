import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

/** A glass card on the aurora (canvas: radius 14, line border). */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cn('eb-enter rounded-[14px] border border-line bg-surface backdrop-blur-sm', className)} />;
}

export function CardHeader({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-[18px] pb-2">
      <h2 className="text-[15px] font-semibold text-strong">{title}</h2>
      {actions}
    </div>
  );
}

/** A small uppercase label over a figure or a section (canvas: 12px, semibold, muted). */
export function Eyebrow({ className, ...rest }: HTMLAttributes<HTMLParagraphElement>) {
  return <p {...rest} className={cn('flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-muted uppercase', className)} />;
}
