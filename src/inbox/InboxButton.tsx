import { Inbox as InboxIcon } from 'lucide-react';
import { NavLink } from 'react-router';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { useInbox } from './useInbox';

/** The inbox in the top bar with the number of things that wait. */
export function InboxButton() {
  const count = useInbox()?.length ?? 0;
  const label = count ? t('Inbox: {0} waiting', count) : t('Inbox');
  return (
    <NavLink
      to="/inbox"
      aria-label={label}
      title={label}
      className={({ isActive }) => cn('relative grid size-8 shrink-0 place-items-center rounded-lg border transition-colors hover:bg-raised', isActive ? 'border-primary-500 text-link' : 'border-line-strong text-ink')}
    >
      <InboxIcon aria-hidden className="size-4" />
      {count > 0 && (
        <span aria-hidden className="absolute -top-1.5 -right-1.5 grid min-w-4 place-items-center rounded-full bg-primary-500 px-1 text-[10px] leading-4 font-bold text-[#1e1b4b]">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </NavLink>
  );
}
