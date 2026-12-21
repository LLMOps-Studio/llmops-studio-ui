import { BookOpen, ChevronDown, LogOut, Moon, RotateCcw, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAccess, useLogout, useMe } from '../auth/session';
import { BrandMark, Button } from '../components/ui';
import { useInstalledLabs } from '../labs/installed';
import { cn } from '../lib/utils';
import { GettingStartedCard } from '../onboarding/GettingStarted';
import { ProjectPicker } from '../projects/ProjectPicker';
import { Theme, useTheme } from '../theme/theme';
import { NAVIGATION, type NavGroup, type NavItem } from './navigation';
import { SystemStatusBadge } from './SystemStatusBadge';

/** The top bar of every signed-in page: navigation, project, theme, help and the user. */
export function TopBar() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[var(--eb-glass)] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4 lg:px-6">
        <Link to="/fleet" className="mr-2 flex items-center gap-2 rounded-lg" aria-label="Evenbeam home">
          <BrandMark className="size-6 text-ink" />
          <span className="hidden text-[15px] font-semibold tracking-tight text-ink sm:inline">Evenbeam</span>
        </Link>
        <MainNav />
        <span className="flex-1" />
        <ProjectPicker />
        <SystemStatusBadge />
        <ThemeButton />
        <HelpMenu />
        <UserMenu />
      </div>
    </header>
  );
}

function MainNav() {
  const access = useAccess();
  const labs = useInstalledLabs();
  const [open, setOpen] = useState<string | null>(null);
  const location = useLocation();
  const nav = useRef<HTMLElement>(null);

  useEffect(() => setOpen(null), [location.pathname]);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (nav.current && !nav.current.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const groups = NAVIGATION.map((group) => ({
    ...group,
    items: group.items.filter((item) => (!item.visible || (access && item.visible(access))) && labs.isInstalled(item.lab)),
  })).filter((group) => group.items.length > 0);

  return (
    <nav ref={nav} aria-label="Main" className="flex min-w-0 items-center gap-0.5" onKeyDown={(event) => event.key === 'Escape' && setOpen(null)}>
      {groups.map((group) =>
        group.items.length === 1 ? (
          <TopLink key={group.label} item={group.items[0]} />
        ) : (
          <TopMenu
            key={group.label}
            group={group}
            open={open === group.label}
            active={group.items.some((item) => location.pathname.startsWith(item.to))}
            onToggle={() => setOpen(open === group.label ? null : group.label)}
          />
        ),
      )}
    </nav>
  );
}

function TopLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        cn(
          'flex h-8 items-center rounded-lg px-3 text-sm whitespace-nowrap transition-colors',
          isActive ? 'bg-primary-950 font-semibold text-primary-300' : 'text-ink-soft hover:bg-raised hover:text-ink',
        )
      }
    >
      {item.label}
    </NavLink>
  );
}

function TopMenu({ group, open, active, onToggle }: { group: NavGroup; open: boolean; active: boolean; onToggle: () => void }) {
  const id = `menu-${group.label.toLowerCase()}`;
  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className={cn(
          'flex h-8 items-center gap-1 rounded-lg px-3 text-sm whitespace-nowrap transition-colors',
          active ? 'bg-primary-950 font-semibold text-primary-300' : 'text-ink-soft hover:bg-raised hover:text-ink',
        )}
      >
        {group.label}
        <ChevronDown aria-hidden className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
      </button>
      <ul id={id} hidden={!open} className="eb-pop fixed z-50 mt-1 w-72 rounded-xl border border-line-strong bg-pop p-1.5 shadow-xl">
        {group.items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              aria-label={item.label}
              aria-describedby={item.hint ? `${id}-${item.to}` : undefined}
              className={({ isActive }) =>
                cn('flex items-start gap-3 rounded-lg px-2.5 py-2 hover:bg-raised', isActive ? 'text-primary-300' : 'text-ink')
              }
            >
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-primary-950 text-primary-300">
                <item.icon aria-hidden className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{item.label}</span>
                {item.hint && (
                  <span id={`${id}-${item.to}`} className="block text-xs text-ink-muted">
                    {item.hint}
                  </span>
                )}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ThemeButton() {
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={() => Theme.toggle()}
      aria-label={`Switch to the ${next} theme`}
      title={`Switch to the ${next} theme`}
      className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-raised hover:text-ink"
    >
      {theme === 'dark' ? <Sun aria-hidden className="size-4" /> : <Moon aria-hidden className="size-4" />}
    </button>
  );
}

/** The small ? of the top bar: the guide and the getting-started card. */
function HelpMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div ref={box} className="relative" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <button
        type="button"
        aria-label="Help"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="grid size-6 place-items-center rounded-full border border-line-strong text-xs font-bold text-ink-soft hover:border-primary-400 hover:text-primary-300"
      >
        ?
      </button>
      {open && (
        <div role="dialog" aria-label="Help" className="eb-pop absolute right-0 z-50 mt-2 w-80 rounded-xl border border-line-strong bg-pop p-3 shadow-xl">
          <p className="text-sm font-semibold text-ink">Help</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Move the pointer on a <span className="font-semibold text-ink-soft">?</span> next to a figure to see what it means.
          </p>
          <div className="mt-3 space-y-1">
            <Link to="/help" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink hover:bg-raised">
              <BookOpen aria-hidden className="size-4 text-primary-300" />
              How to use: the release flow in five steps
            </Link>
            <button
              type="button"
              onClick={() => {
                GettingStartedCard.show();
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-ink hover:bg-raised"
            >
              <RotateCcw aria-hidden className="size-4 text-primary-300" />
              Show the getting-started card on Fleet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { data: me } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const role = me?.is_admin ? 'admin' : (Object.values(me?.roles ?? {})[0] ?? 'no team');
  const initials = (me?.display_name || me?.username || '?').slice(0, 2).toUpperCase();
  const signOut = () => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) });
  return (
    <div className="flex items-center gap-2 border-l border-line pl-3">
      <span aria-hidden className="grid size-8 place-items-center rounded-full bg-primary-950 text-xs font-semibold text-primary-300">
        {initials}
      </span>
      <div className="hidden text-right leading-tight lg:block">
        <p className="max-w-32 truncate text-sm whitespace-nowrap text-ink">{me?.username}</p>
        <p className="text-xs whitespace-nowrap text-ink-muted">{role}</p>
      </div>
      <Button variant="ghost" size="sm" onClick={signOut} busy={logout.isPending} aria-label="Sign out" title="Sign out">
        <LogOut aria-hidden className="size-4" />
      </Button>
    </div>
  );
}
