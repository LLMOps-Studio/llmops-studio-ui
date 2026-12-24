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
      className={({ isActive }) => cn('flex h-9 shrink-0 items-center gap-2 rounded-[10px] border px-2.5 text-[13px] transition-colors sm:px-3 hover:bg-raised', isActive ? 'border-primary-500 text-link' : 'border-line-strong text-ink')}
    >
      <InboxIcon aria-hidden className="size-4 min-[1400px]:hidden" />
      <span className="hidden min-[1400px]:inline">{t('Inbox')}</span>
      {count > 0 && (
        <span aria-hidden className="grid min-w-[18px] place-items-center rounded-full bg-primary-500 px-1 text-[11px] leading-[18px] font-bold text-[#1e1b4b]">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </NavLink>
  );
}
