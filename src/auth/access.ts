import type { Me } from '../api/types';

/**
 * What the signed-in user may do, from `/me`. The UI hides what the user
 * cannot do; the API still checks every request.
 */
export class Access {
  constructor(private readonly me: Me) {}

  get isAdmin(): boolean {
    return this.me.is_admin;
  }

  get teams(): string[] {
    return Object.keys(this.me.roles).sort();
  }

  /** In one team, or (without a team) in any team. */
  can(permission: string, team?: string): boolean {
    if (this.me.is_admin) return true;
    if (team !== undefined) return (this.me.permissions[team] ?? []).includes(permission);
    return Object.values(this.me.permissions).some((list) => list.includes(permission));
  }

  /** Admin-only actions: users, teams, audit log, gate override. */
  canAdmin(permission: string): boolean {
    return this.me.admin_permissions.includes(permission);
  }
}
