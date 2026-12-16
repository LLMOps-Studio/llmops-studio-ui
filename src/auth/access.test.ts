import type { Me } from '../api/types';
import { Access } from './access';

const engineer: Me = {
  user_id: 2,
  username: 'eng',
  display_name: 'Eng',
  is_admin: false,
  roles: { support: 'engineer' },
  permissions: { support: ['gate.run', 'version.read'] },
  admin_permissions: [],
  project_roles: {},
  project_permissions: {},
};

describe('Access', () => {
  it('checks permissions per team', () => {
    const access = new Access(engineer);
    expect(access.can('gate.run', 'support')).toBe(true);
    expect(access.can('gate.run', 'ops')).toBe(false);
    expect(access.can('version.promote', 'support')).toBe(false);
    expect(access.can('gate.run')).toBe(true);
  });

  it('lets an admin do everything', () => {
    const access = new Access({ ...engineer, is_admin: true, roles: {}, permissions: {}, admin_permissions: ['audit.read'] });
    expect(access.can('version.promote', 'any-team')).toBe(true);
    expect(access.canAdmin('audit.read')).toBe(true);
    expect(new Access(engineer).canAdmin('audit.read')).toBe(false);
  });
});
