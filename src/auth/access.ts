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

  /**
   * In a project: everything in a personal project (team null), which only
   * its owner sees. In a team project: a team lead may do everything; the
   * others what their project role allows. Without ``project`` the team
   * role decides (old callers).
   */
  canIn(permission: string, team: string | null, project?: string): boolean {
    if (team === null || this.me.is_admin) return true;
    if (project === undefined || this.me.roles[team] === 'lead') return this.can(permission, team);
    return (this.me.project_permissions?.[project] ?? []).includes(permission);
  }

  /** The user's role in a team project; undefined: the name only. */
  projectRole(project: string, team: string | null): string | undefined {
    if (team === null) return undefined;
    if (this.me.roles[team] === 'lead') return 'lead';
    return this.me.project_roles?.[project];
  }

  /**
   * The team of a project that a reference names (``<project>/<agent>@vN``):
   * a team project has the slug of its team; other projects the user sees
   * are personal.
   */
  teamOf(project: string): string | null {
    return project in this.me.roles ? project : null;
  }

  /** Admin-only actions: users, teams, audit log, gate override. */
  canAdmin(permission: string): boolean {
    return this.me.admin_permissions.includes(permission);
  }
}
