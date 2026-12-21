import type { ReactNode } from 'react';

/** The title row of a page: title and one line on the left, actions on the right. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-[26px] leading-tight font-semibold text-strong">{title}</h1>
        {description && <p className="max-w-3xl text-sm text-ink-muted">{description}</p>}
      </div>
      <span className="flex-1" />
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
