import { NavLink } from 'react-router';
import { useAccess } from '../auth/session';
import { useInstalledLabs } from '../labs/installed';
import { cn } from '../lib/utils';
import { BRAND_ICON, NAVIGATION } from './navigation';

export function Sidebar() {
  const access = useAccess();
  const labs = useInstalledLabs();
  const Brand = BRAND_ICON;
  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-canvas">
      <div className="flex h-14 items-center gap-2 px-4">
        <Brand aria-hidden className="size-5 text-primary-400" />
        <span className="text-sm font-semibold tracking-tight">LLMOps Studio</span>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
        {NAVIGATION.map((group) => {
          const items = group.items.filter((item) => (!item.visible || (access && item.visible(access))) && labs.isInstalled(item.lab));
          if (items.length === 0) return null;
          return (
            <div key={group.label}>
              <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">{group.label}</p>
              <ul className="space-y-0.5">
                {items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      className={({ isActive }) =>
                        cn(
                          'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm',
                          isActive ? 'bg-primary-950 font-semibold text-primary-100' : 'text-ink-soft hover:bg-raised hover:text-ink',
                        )
                      }
                    >
                      <item.icon aria-hidden className="size-4" />
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
