import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useLogout, useMe } from '../auth/session';
import { Button } from '../components/ui';
import { ProjectPicker } from '../projects/ProjectPicker';
import { SystemStatusBadge } from './SystemStatusBadge';

export function Header() {
  const { data: me } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();

  const role = me?.is_admin ? 'admin' : Object.values(me?.roles ?? {})[0] ?? 'no team';
  const initials = (me?.display_name || me?.username || '?').slice(0, 2).toUpperCase();

  const signOut = () => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) });

  return (
    <header className="flex h-14 shrink-0 items-center justify-end gap-3 border-b border-line px-6">
      <ProjectPicker />
      <SystemStatusBadge />
      <div className="flex items-center gap-2">
        <span aria-hidden className="grid size-8 place-items-center rounded-full bg-primary-950 text-xs font-semibold text-primary-200">
          {initials}
        </span>
        <div className="text-right leading-tight">
          <p className="text-sm text-ink">{me?.display_name || me?.username}</p>
          <p className="text-xs text-ink-muted">{role}</p>
        </div>
      </div>
      <Button variant="ghost" size="sm" onClick={signOut} busy={logout.isPending} aria-label="Sign out">
        <LogOut aria-hidden className="size-4" />
      </Button>
    </header>
  );
}
