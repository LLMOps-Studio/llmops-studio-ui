import { TokensLeft } from '../projects/TokensLeft';
import { useSelectedProject } from '../projects/ProjectContext';
import { ChevronDown, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAccess, useLogout, useMe } from '../auth/session';
import { BrandMark } from '../components/ui';
import { InboxButton } from '../inbox/InboxButton';
import { useInstalledLabs } from '../labs/installed';
import { cn } from '../lib/utils';
import { GettingStartedCard } from '../onboarding/GettingStarted';
import { HelpIcons, useHelpIcons } from '../onboarding/HelpIcons';
import { PageHelp } from '../onboarding/pageHelp';
import { ProjectPicker } from '../projects/ProjectPicker';
import { Theme, useTheme } from '../theme/theme';
import { isInside, NAVIGATION, type NavGroup, type NavItem } from './navigation';
import { SystemStatusBadge } from './SystemStatusBadge';
import { t } from '../i18n';
import { LanguageButton } from '../i18n/LanguageButton';

const NAV_ITEM = 'flex items-center gap-1 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors';
const NAV_ON = 'bg-chip font-semibold text-chip-ink';
const NAV_OFF = 'text-ink-muted hover:text-ink';

/** The top bar of every signed-in page (canvas: AppTopBar). Under the xl
 * width the menu groups, the project picker, language and theme move into a
 * panel that the menu button opens. */
export function TopBar() {
  const [open, setOpen] = useState(false);
  const selected = useSelectedProject();
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[var(--eb-glass)] backdrop-blur-md">
      <div className="mx-auto flex min-h-14 max-w-[1440px] items-center gap-x-2 px-4 py-2.5 sm:gap-x-4 sm:px-6">
        <Link to="/fleet" className="flex shrink-0 items-center gap-2.5 rounded-lg" aria-label={t('Evenbeam home')}>
          <BrandMark className="size-[26px] text-strong" />
          <span className="text-base font-semibold text-strong">{t('Evenbeam')}</span>
        </Link>
        <div className="hidden shrink-0 xl:block">
          <MainNav />
        </div>
        <span className="flex-1" />
        <div className="hidden items-center gap-x-4 md:flex">
          <TokensLeft everywhere project={selected} className="hidden min-[1440px]:inline-flex" />
          <ProjectPicker />
          <SystemStatusBadge />
        </div>
        <div className="hidden items-center gap-x-4 sm:flex">
          <LanguageButton />
          <ThemeButton />
        </div>
        <InboxButton />
        <HelpMenu />
        <UserBadge />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? t('Close menu') : t('Open menu')}
          onClick={() => setOpen(!open)}
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-line-strong text-ink transition-colors hover:bg-raised xl:hidden"
        >
          {open ? <X aria-hidden className="size-4" /> : <Menu aria-hidden className="size-4" />}
        </button>
      </div>
      {open && <MobileMenu />}
    </header>
  );
}

/** The menu groups the user may open: hidden pages and missing labs are left out. */
function useNavGroups(): NavGroup[] {
  const access = useAccess();
  const labs = useInstalledLabs();
  return NAVIGATION.map((group) => ({
    ...group,
    items: group.items.filter((item) => (!item.visible || (access && item.visible(access))) && labs.isInstalled(item.lab)),
  })).filter((group) => group.items.length > 0);
}

function MainNav() {
  const groups = useNavGroups();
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

  return (
    <nav ref={nav} aria-label={t('Main')} className="flex flex-wrap items-center gap-0.5" onKeyDown={(event) => event.key === 'Escape' && setOpen(null)}>
      {groups.map((group) =>
        group.items.length === 1 ? (
          <TopLink key={group.label} item={group.items[0]} />
        ) : (
          <TopMenu
            key={group.label}
            group={group}
            open={open === group.label}
            active={group.items.some((item) => isInside(item, location.pathname))}
            onToggle={() => setOpen(open === group.label ? null : group.label)}
          />
        ),
      )}
    </nav>
  );
}

/** The panel of the menu button on narrow screens: every group as a list. */
function MobileMenu() {
  const groups = useNavGroups();
  const { pathname } = useLocation();
  return (
    <div id="mobile-menu" className="eb-pop max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line px-4 pt-3 pb-5 sm:px-6 xl:hidden">
      <div className="mb-4 flex flex-wrap items-center gap-3 md:hidden">
        <ProjectPicker />
        <SystemStatusBadge />
      </div>
      <nav aria-label={t('Main')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            <span className="px-2.5 text-[11px] font-bold tracking-wider text-ink-muted uppercase">{group.label}</span>
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn('flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-raised', isInside(item, pathname) ? 'bg-chip font-semibold text-chip-ink' : 'text-ink')}
              >
                <item.icon aria-hidden className="size-4 shrink-0 text-primary-500" />
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-4 flex items-center gap-3 border-t border-line pt-4 sm:hidden">
        <LanguageButton />
        <ThemeButton />
      </div>
    </div>
  );
}

function TopLink({ item }: { item: NavItem }) {
  return (
    <NavLink to={item.to} className={({ isActive }) => cn(NAV_ITEM, isActive ? NAV_ON : NAV_OFF)}>
      {item.label}
    </NavLink>
  );
}

function TopMenu({ group, open, active, onToggle }: { group: NavGroup; open: boolean; active: boolean; onToggle: () => void }) {
  const id = `menu-${group.label.toLowerCase()}`;
  const { pathname } = useLocation();
  return (
    <div className="relative">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className={cn(NAV_ITEM, active ? NAV_ON : NAV_OFF)}>
        {group.label}
        <ChevronDown aria-hidden className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <ul id={id} hidden={!open} className="eb-pop absolute top-full left-0 z-50 mt-1.5 w-72 rounded-xl border border-line-strong bg-pop p-1.5 shadow-[0_12px_32px_rgba(2,6,23,.35)]">
        {group.items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              aria-label={item.label}
              aria-describedby={item.hint ? `${id}-${item.to}` : undefined}
              className={cn('flex items-start gap-3 rounded-lg px-2.5 py-2 transition-colors hover:bg-raised', isInside(item, pathname) ? 'text-link' : 'text-ink')}
            >
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-amber-soft text-primary-500">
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
  const label = theme === 'dark' ? t('Light theme') : t('Dark theme');
  return (
    <button
      type="button"
      onClick={() => Theme.toggle()}
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center rounded-lg border border-line-strong text-ink transition-colors hover:bg-raised"
    >
      {theme === 'dark' ? <Sun aria-hidden className="size-4" /> : <Moon aria-hidden className="size-4" />}
    </button>
  );
}

/** True when the key press comes from a field, where ? is text. */
function typing(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  return Boolean(target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)));
}

/** The ? of the top bar (canvas: Help dialog). The ? key opens it on any page. */
function HelpMenu() {
  const [open, setOpen] = useState(false);
  const [explain, setExplain] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const icons = useHelpIcons();
  const page = PageHelp.of(location.pathname);

  useEffect(() => {
    setOpen(false);
    setExplain(false);
  }, [location.pathname]);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === '?' && !event.ctrlKey && !event.metaKey && !typing(event)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', key);
    };
  }, []);

  const item = 'block w-full rounded-md px-1 py-0.5 text-left text-sm text-link hover:underline';
  return (
    <div ref={box} className="relative" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <button
        type="button"
        aria-label={t('Help')}
        title={t('Help (?)')}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="grid size-6 place-items-center rounded-full border border-line-strong text-xs font-bold text-ink transition-colors hover:border-primary-500"
      >
        ?
      </button>
      {open && (
        <div role="dialog" aria-label={t('Help')} className="eb-pop absolute top-full right-0 z-50 mt-3 flex w-[270px] flex-col gap-2.5 rounded-xl border border-line-strong bg-pop p-3.5 text-sm shadow-[0_12px_32px_rgba(2,6,23,.35)]">
          <span className="font-semibold text-strong">{t('Help')}</span>
          {page && (
            <button type="button" className={item} aria-expanded={explain} onClick={() => setExplain(!explain)}>
              {t('Explain this page')}
            </button>
          )}
          {page && explain && (
            <p className="eb-pop rounded-lg bg-well p-2.5 text-xs leading-relaxed text-ink">
              <span className="font-semibold text-strong">{page.title}.</span> {page.text}
            </p>
          )}
          <button type="button" className={item} onClick={() => HelpIcons.toggle()}>
            {icons ? t('Hide the help icons (?)') : t('Show the help icons (?)')}
          </button>
          <button
            type="button"
            className={item}
            onClick={() => {
              GettingStartedCard.show();
              navigate('/fleet');
            }}
          >
            {t('Take the 5-step tour again')}
          </button>
          <Link to="/help" className={item}>
            {t('Documentation')}
          </Link>
          <span className="text-xs text-ink-muted">{t('Shortcut: press ? on any page')}</span>
        </div>
      )}
    </div>
  );
}

function UserBadge() {
  const { data: me } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const role = me?.is_admin ? 'admin' : (Object.values(me?.roles ?? {})[0] ?? 'no team');
  const initials = (me?.display_name || me?.username || '?').slice(0, 2).toUpperCase();
  const signOut = () => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) });
  return (
    <>
      <Link to="/profile" aria-label={t('My profile: {0}', me?.username ?? '')} title={t('My profile')} className="flex items-center gap-2 rounded-lg text-[13px] transition-colors hover:text-link">
        <span aria-hidden className="grid size-7 place-items-center rounded-full bg-primary-500 text-[11px] font-bold text-[#1e1b4b]">
          {initials}
        </span>
        <span className="hidden max-w-40 truncate md:inline xl:max-[1400px]:hidden">
          {me?.display_name || me?.username} · {t(role)}
        </span>
      </Link>
      <button
        type="button"
        onClick={signOut}
        disabled={logout.isPending}
        aria-label={t('Sign out')}
        title={t('Sign out')}
        className="grid size-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-raised hover:text-ink"
      >
        <LogOut aria-hidden className="size-4" />
      </button>
    </>
  );
}
