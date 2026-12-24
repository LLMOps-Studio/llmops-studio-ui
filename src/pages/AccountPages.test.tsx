import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me } from '../api/types';
import { AppShell } from '../layout/AppShell';
import { FAILED_GATE, ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { AccessPage } from './AccessPage';
import { AgentDetailPage } from './AgentDetailPage';
import { GateRunPage } from './GateRunPage';
import { GateRunsPage } from './GateRunsPage';
import { TeamsPage } from './TeamsPage';

const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };
const ADMIN: Me = { ...ME, username: 'admin', is_admin: true, admin_permissions: ['user.manage', 'team.create'] };
const LEAD: Me = {
  ...ME,
  permissions: { support: ['agent.read', 'gate.read', 'gate.run', 'run.stop', 'team.members', 'version.promote'] },
};
const USERS = [
  { id: 1, username: 'admin', display_name: 'Admin', is_active: true, is_admin: true },
  { id: 2, username: 'eve', display_name: 'Eve', is_active: true, is_admin: false },
  { id: 3, username: 'tom', display_name: 'Tom', is_active: false, is_admin: false },
];
const TEAM = { slug: 'support', name: 'Support', members: { lead: 'lead' }, rollback_needs_gate: false };
const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/access', element: <AccessPage /> },
      { path: '/teams', element: <TeamsPage /> },
      { path: '/gates', element: <GateRunsPage /> },
      { path: '/gates/:id', element: <GateRunPage /> },
      { path: '/agents/:project/:agent', element: <AgentDetailPage /> },
    ],
  },
];

function stub(me: Me): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, me)
    .on('GET', '/api/v1/system/status', 200, STATUS)
    .on('GET', '/api/v1/teams', 200, [TEAM])
    .on('GET', '/api/v1/users', 200, USERS)
    .on('GET', '/api/v1/agents', 200, [])
    .on('GET', '/api/v1/me/api-keys', 200, []);
}

async function sent(fetch: FetchStub, method: string, path: string): Promise<unknown> {
  const found = () => fetch.requests.find((request) => request.method === method && new URL(request.url).pathname.endsWith(path));
  await waitFor(() => expect(found()).toBeDefined());
  return found()!.clone().json();
}

/** jsdom has no EventSource; a running gate opens one. */
class SilentEvents {
  addEventListener(): void {}
  removeEventListener(): void {}
  close(): void {}
}

describe('accounts', () => {
  it('deactivates a user after a question and activates another', async () => {
    const fetch = stub(ADMIN).on('PATCH', '/api/v1/users/eve', 200, USERS[1]).on('PATCH', '/api/v1/users/tom', 200, USERS[2]);
    fetch.install();
    renderRoutes(routes, '/access');

    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate eve' }));
    expect(fetch.requests.some((request) => request.method === 'PATCH')).toBe(false);
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate' }));
    expect(await sent(fetch, 'PATCH', '/users/eve')).toEqual({ is_active: false });

    await userEvent.click(screen.getByRole('button', { name: 'Activate tom' }));
    expect(await sent(fetch, 'PATCH', '/users/tom')).toEqual({ is_active: true });
    expect(screen.queryByRole('button', { name: 'Deactivate admin' })).not.toBeInTheDocument();
  });

  it('gives a user a new password', async () => {
    const fetch = stub(ADMIN).on('PUT', '/api/v1/users/eve/password', 204);
    fetch.install();
    renderRoutes(routes, '/access');

    await userEvent.click(await screen.findByRole('button', { name: 'New password for eve' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('New password'), 'a-long-password');
    await userEvent.click(dialog.getByRole('button', { name: 'Set password' }));
    expect(await sent(fetch, 'PUT', '/users/eve/password')).toEqual({ password: 'a-long-password' });
  });

  it('lets every user change their own password', async () => {
    const fetch = stub(LEAD).on('PUT', '/api/v1/me/password', 204);
    fetch.install();
    renderRoutes(routes, '/access');

    await userEvent.type(await screen.findByLabelText('Current password'), 'old-password-1');
    await userEvent.type(screen.getByLabelText('New password'), 'new-password-12');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await sent(fetch, 'PUT', '/me/password')).toEqual({ current: 'old-password-1', password: 'new-password-12' });
  });
});

describe('teams', () => {
  it('lets the lead change the roll back rule', async () => {
    const fetch = stub(LEAD).on('PATCH', '/api/v1/teams/support', 200, { ...TEAM, rollback_needs_gate: true });
    fetch.install();
    renderRoutes(routes, '/teams');

    await userEvent.click(await screen.findByRole('tab', { name: 'Rules' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: /A roll back needs a gate/ }));
    expect(await sent(fetch, 'PATCH', '/teams/support')).toEqual({ rollback_needs_gate: true });
  });

  it('creates a team with its lead', async () => {
    const fetch = stub(ADMIN).on('POST', '/api/v1/teams', 201, { ...TEAM, slug: 'sales' });
    fetch.install();
    renderRoutes(routes, '/teams');

    await userEvent.click(await screen.findByRole('button', { name: 'New team' }));
    await userEvent.type(await screen.findByLabelText('Slug'), 'sales');
    await userEvent.type(screen.getByLabelText('Name'), 'Sales');
    await screen.findByRole('option', { name: 'Eve' });
    expect(screen.queryByRole('option', { name: 'Tom' })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Lead'), 'eve');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await sent(fetch, 'POST', '/teams')).toEqual({ slug: 'sales', name: 'Sales', lead: 'eve' });
  });
});

describe('gates', () => {
  it('stops a running gate', async () => {
    vi.stubGlobal('EventSource', SilentEvents);
    const running = { ...FAILED_GATE, verdict: null, summary: null };
    const fetch = stub(LEAD).on('GET', '/api/v1/gates/7', 200, running).on('POST', '/api/v1/runs/run-7/stop', 200, {});
    fetch.install();
    renderRoutes(routes, '/gates/7');

    await userEvent.click(await screen.findByRole('button', { name: 'Stop gate 7' }));
    await waitFor(() => expect(fetch.requests.some((request) => request.url.includes('/runs/run-7/stop'))).toBe(true));
    expect(await screen.findByText('Stopped. Its place in the queue is free.')).toBeInTheDocument();
  });

  it('shows a stopped gate without a stop button', async () => {
    stub(LEAD).on('GET', '/api/v1/gates/7', 200, { ...FAILED_GATE, verdict: 'STOPPED', summary: null }).install();
    renderRoutes(routes, '/gates/7');

    expect(await screen.findByText('STOPPED')).toBeInTheDocument();
    expect(screen.getByText(/an earlier verdict of this version stays/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Stop gate 7' })).not.toBeInTheDocument();
  });

  it('asks the server for the filtered page', async () => {
    const fetch = stub(LEAD).on('GET', '/api/v1/gates', 200, [FAILED_GATE]);
    fetch.install();
    renderRoutes(routes, '/gates?view=time');

    await userEvent.click(await screen.findByRole('button', { name: 'FAIL' }));
    await userEvent.type(screen.getByLabelText('Find an agent'), 'tri');
    await waitFor(() =>
      expect(
        fetch.requests.some((request) => {
          const query = new URL(request.url).searchParams;
          return query.get('verdict') === 'FAIL' && query.get('agent') === 'tri' && query.get('offset') === '0';
        }),
      ).toBe(true),
    );
  });
});

describe('roll back', () => {
  it('puts an earlier production version back with a required note', async () => {
    const base = '/api/v1/agents/refund-bot';
    const version = (number: number, stage: string, can_roll_back: boolean) => ({
      ref: `support/refund-bot@v${number}`,
      number,
      content_hash: 'a'.repeat(64),
      stage,
      spec: { model: 'm', prompt: { name: 'p', version: '1', system: '', template: '{q}' }, tools: [], params: {} },
      created_by: 'lead',
      created_at: '2026-12-09T10:00:00Z',
      last_gate: 'FAIL',
      can_roll_back,
    });
    const fetch = stub(LEAD)
      .on('GET', base, 200, { project: 'support', team: 'support', slug: 'refund-bot', type: 'rag', description: '', owner: null, on_call: '', production: 2, latest: 2 })
      .on('GET', `${base}/versions`, 200, [version(2, 'production', false), version(1, 'retired', true)])
      .on('POST', `${base}/versions/1/stage`, 200, version(1, 'production', false));
    fetch.install();
    renderRoutes(routes, '/agents/support/refund-bot?v=1');

    await userEvent.click(await screen.findByRole('button', { name: 'Roll back to this version' }));
    const note = screen.getByLabelText('Decision note for production');
    expect(note).toBeRequired();
    expect(screen.getByText(/It takes the place of v2 now, without a new gate/)).toBeInTheDocument();
    await userEvent.type(note, 'v2 gives wrong refunds');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await sent(fetch, 'POST', '/versions/1/stage')).toEqual({ stage: 'production', reason: 'v2 gives wrong refunds' });
  });
});
