import { fireEvent, screen, within } from '@testing-library/react';
import { AppShell } from '../layout/AppShell';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { GateRunsPage } from './GateRunsPage';
import { ProjectsPage } from './ProjectsPage';
import { RunsPage } from './RunsPage';

const STATUS = {
  executor: 'celery',
  gateway: { reachable: true, egress_mode: 'local-only', providers: ['ollama'] },
  runs: { waiting: 1, running: 1 },
};

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/gates', element: <GateRunsPage /> },
      { path: '/runs', element: <RunsPage /> },
      { path: '/projects', element: <ProjectsPage /> },
    ],
  },
];

const NIGHT = { id: 3, started_at: '2026-12-17T02:00:00Z', started_by: null, ran: 1, skipped: 1, errors: 0 };

function stub(me = ME): FetchStub {
  return new FetchStub().on('GET', '/api/v1/me', 200, me).on('GET', '/api/v1/system/status', 200, STATUS);
}

describe('nightly checks', () => {
  it('shows the affected versions and the report of the last check', async () => {
    stub()
      .on('GET', '/api/v1/revalidation/preview', 200, [
        { project: 'support', version: 'support/triage@v1', suite: 'extraction@2', changes: [{ field: 'suite', before: 'extraction@1', after: 'extraction@2' }] },
      ])
      .on('GET', '/api/v1/revalidation/nights', 200, [NIGHT])
      .on('GET', '/api/v1/revalidation/nights/3', 200, {
        ...NIGHT,
        entries: [
          { project: 'support', version: 'support/triage@v1', outcome: 'ran', reason: 'suite: extraction@1 → extraction@2', changes: null, gate_id: 9, verdict: 'PASS' },
          { project: 'support', version: 'support/refund@v2', outcome: 'skipped', reason: 'inputs unchanged since gate #4', changes: null, gate_id: null, verdict: null },
        ],
      })
      .install();
    renderRoutes(routes, '/gates?tab=nightly');

    expect(await screen.findByText('Check #3')).toBeInTheDocument();
    const pending = (await screen.findByText('support/triage@v1', { selector: 'td > span' })).closest('tr')!;
    expect(within(pending).getByText(/^suite:/)).toBeInTheDocument();
    const ran = (await screen.findByText('suite: extraction@1 → extraction@2')).closest('tr')!;
    expect(within(ran).getByRole('link')).toHaveAttribute('href', '/gates/9');
    expect(screen.getByText('inputs unchanged since gate #4')).toBeInTheDocument();
    // Only a platform admin starts a check.
    expect(screen.queryByRole('button', { name: /Check now/ })).not.toBeInTheDocument();
  });
});

describe('run queue', () => {
  it('lists the queued runs with their place', async () => {
    stub()
      .on('GET', '/api/v1/runs', 200, [])
      .on('GET', '/api/v1/workflows', 200, [])
      .on('GET', '/api/v1/runs/queue', 200, [
        { run_id: 'abcdef0123456789', project: 'support', workflow: 'gate-triage', position: 1, created_at: '2026-12-17T10:00:00Z' },
      ])
      .install();
    renderRoutes(routes, '/runs');

    expect(await screen.findByText('Queue · 1 waiting')).toBeInTheDocument();
    const row = screen.getByText('abcdef01').closest('tr')!;
    expect(within(row).getByText('gate-triage')).toBeInTheDocument();
  });
});

describe('project quota', () => {
  it('shows the use of today and lets an admin set the limits', async () => {
    const admin = { ...ME, is_admin: true, admin_permissions: ['platform.admin'] };
    const fetch = stub(admin)
      .on('GET', '/api/v1/teams', 200, [])
      .on('GET', '/api/v1/projects/support/quota', 200, {
        project: 'support',
        day: '2026-12-17',
        requests_per_day: 100,
        tokens_per_day: null,
        requests_today: 40,
        tokens_today: 1200,
      })
      .on('PUT', '/api/v1/admin/projects/support/quota', 200, {
        project: 'support',
        day: '2026-12-17',
        requests_per_day: 50,
        tokens_per_day: null,
        requests_today: 40,
        tokens_today: 1200,
      });
    fetch.install();
    renderRoutes(routes, '/projects');

    fireEvent.click(await screen.findByRole('button', { name: 'Model use of Support' }));
    expect(await screen.findByText('Model requests: 40 of 100')).toBeInTheDocument();
    expect(screen.getByText(/Tokens: 1,200 \(no limit\)/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Requests a day'), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save limits' }));
    expect(await screen.findByText('Model requests: 40 of 50')).toBeInTheDocument();
    const put = fetch.requests.find((request) => request.method === 'PUT')!;
    expect(await put.clone().json()).toEqual({ requests_per_day: 50, tokens_per_day: null });
  });
});
