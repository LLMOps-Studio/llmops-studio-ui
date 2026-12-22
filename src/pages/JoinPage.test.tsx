import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FetchStub, renderRoutes } from '../test/render';
import { JoinPage } from './JoinPage';

const PREVIEW = {
  team: 'support',
  team_name: 'Support',
  role: 'engineer',
  project: 'triage',
  project_name: 'Triage',
  project_role: 'reviewer',
  expires_at: '2030-01-01T00:00:00Z',
};

const ME = {
  user_id: 9,
  username: 'zeynep',
  display_name: 'zeynep',
  is_admin: false,
  roles: { support: 'engineer' },
  permissions: {},
  admin_permissions: [],
  project_roles: { triage: 'reviewer' },
  project_permissions: {},
};

const routes = [
  { path: '/join/:token', element: <JoinPage /> },
  { path: '/fleet', element: <p>fleet page</p> },
  { path: '/login', element: <p>login page</p> },
];

describe('sign-up with an invite link', () => {
  it('shows the team and roles, then signs the new user in', async () => {
    new FetchStub()
      .on('GET', '/api/v1/invites/abc.def', 200, PREVIEW)
      .on('POST', '/api/v1/invites/abc.def/accept', 201, ME)
      .install();
    const { router } = renderRoutes(routes, '/join/abc.def');

    expect(await screen.findByRole('heading', { name: 'Join Support' })).toBeInTheDocument();
    expect(screen.getByText(/as reviewer in project Triage/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Username'), 'zeynep');
    await userEvent.type(screen.getByLabelText('Password'), 'a-long-password-1');
    await userEvent.type(screen.getByLabelText('Password again'), 'a-long-password-1');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('fleet page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/fleet');
  });

  it('blocks the form when the passwords differ', async () => {
    new FetchStub().on('GET', '/api/v1/invites/abc.def', 200, PREVIEW).install();
    renderRoutes(routes, '/join/abc.def');

    await userEvent.type(await screen.findByLabelText('Password'), 'a-long-password-1');
    await userEvent.type(screen.getByLabelText('Password again'), 'another-password');
    expect(screen.getByText('The passwords are not the same.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled();
  });

  it('explains a link that does not work', async () => {
    new FetchStub().on('GET', '/api/v1/invites/old.link', 404, { error: { code: 'not_found', message: 'gone' } }).install();
    renderRoutes(routes, '/join/old.link');

    expect(await screen.findByRole('heading', { name: 'This link does not work' })).toBeInTheDocument();
  });
});
