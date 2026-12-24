import type { ReactNode } from 'react';

/** The title row of a page: where it is, its title, actions on the right. */
export function PageHeader({ crumb, title, description, actions }: { crumb?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end gap-3">
      <div className="flex min-w-0 flex-col gap-[3px]">
        {crumb && <span className="text-[13px] text-ink-muted">{crumb}</span>}
        <h1 className="text-2xl leading-tight font-semibold text-strong">{title}</h1>
        {description && <p className="max-w-3xl text-sm text-ink-muted">{description}</p>}
      </div>
      <span className="flex-1" />
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
