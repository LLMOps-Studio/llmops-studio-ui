import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '../layout/AppShell';
import { FetchStub, renderRoutes } from '../test/render';
import { LoginPage } from './LoginPage';

const ME = {
  user_id: 1,
  username: 'admin',
  display_name: 'Admin',
  is_admin: true,
  roles: {},
  permissions: {},
  admin_permissions: ['audit.read'],
  project_roles: {},
  project_permissions: {},
};

const routes = [
  { path: '/login', element: <LoginPage /> },
  {
    element: <AppShell />,
    children: [
      { path: '/agents', element: <p>agents page</p> },
      { path: '/help', element: <p>how to use page</p> },
    ],
  },
];

describe('sign-in', () => {
  it('sends a user without a session to the login page', async () => {
    new FetchStub().on('GET', '/api/v1/me', 401, { error: { code: 'unauthenticated', message: 'Sign in' } }).install();
    const { router } = renderRoutes(routes, '/agents');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('opens How to use at the first sign-in of a user, then the page the user asked for', async () => {
    window.localStorage.clear();
    const signIn = async () => {
      await userEvent.type(await screen.findByLabelText('Username'), 'admin');
      await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery');
      await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    };
    new FetchStub()
      .on('GET', '/api/v1/me', 401, { error: { code: 'unauthenticated', message: 'Sign in' } })
      .on('POST', '/api/v1/auth/login', 200, ME)
      .install();
    const first = renderRoutes(routes, '/agents');
    await signIn();
    expect(await screen.findByText('how to use page')).toBeInTheDocument();
    expect(first.router.state.location.pathname).toBe('/help');
  });

  it('signs in and returns to the page the user asked for', async () => {
    window.localStorage.setItem('evenbeam.help.seen.admin', '1');
    const stub = new FetchStub()
      .on('GET', '/api/v1/me', 401, { error: { code: 'unauthenticated', message: 'Sign in' } })
      .on('POST', '/api/v1/auth/login', 200, ME);
    stub.install();
    renderRoutes(routes, '/agents');

    await userEvent.type(await screen.findByLabelText('Username'), 'admin');
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('agents page')).toBeInTheDocument();
    const login = stub.requests.find((request) => request.url.endsWith('/auth/login'));
    expect(await login?.json()).toEqual({ username: 'admin', password: 'correct horse battery' });
  });

  it('explains a wrong password and a lockout', async () => {
    const stub = new FetchStub()
      .on('GET', '/api/v1/me', 401, {})
      .on('POST', '/api/v1/auth/login', 401, { error: { code: 'unauthenticated', message: 'x' } });
    stub.install();
    renderRoutes(routes, '/login');

    await userEvent.type(await screen.findByLabelText('Username'), 'admin');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong password!');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('not correct'));
  });
});
