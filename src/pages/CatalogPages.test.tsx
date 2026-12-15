import { screen } from '@testing-library/react';
import { AppShell } from '../layout/AppShell';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { DatasetsPage } from './DatasetsPage';
import { FleetPage } from './FleetPage';
import { HelpPage } from './HelpPage';
import { ObservabilityPage } from './ObservabilityPage';
import { PromptsPage } from './PromptsPage';

const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/datasets', element: <DatasetsPage /> },
      { path: '/prompts', element: <PromptsPage /> },
      { path: '/observability', element: <ObservabilityPage /> },
      { path: '/fleet', element: <FleetPage /> },
      { path: '/help', element: <HelpPage /> },
    ],
  },
];

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/me', 200, ME).on('GET', '/api/v1/system/status', 200, STATUS);
}

describe('datasets', () => {
  it('lists the files with hash and suites and shows a sample', async () => {
    stub()
      .on('GET', '/api/v1/datasets', 200, [
        { path: 'suites/chat.jsonl', items: 40, size_bytes: 10, sha256: 'abcdef0123456789'.padEnd(64, '0'), fields: ['question'], expected_field: 'label', suites: ['chat@1'] },
      ])
      .on('GET', '/api/v1/datasets/sample', 200, { path: 'suites/chat.jsonl', total: 40, rows: [{ id: 'refund-000', label: 'no' }] })
      .install();
    renderRoutes(routes, '/datasets');
    expect(await screen.findByText('chat@1')).toBeInTheDocument();
    expect(screen.getByText('sha abcdef01…')).toBeInTheDocument();
    expect(await screen.findByText(/refund-000/)).toBeInTheDocument();
  });
});

describe('prompts', () => {
  it('shows the next step when there are none', async () => {
    stub().on('GET', '/api/v1/prompts', 200, []).install();
    renderRoutes(routes, '/prompts');
    expect(await screen.findByRole('link', { name: 'push a version' })).toHaveAttribute('href', '/agents');
  });

  it('lists prompts with variables and users', async () => {
    stub()
      .on('GET', '/api/v1/prompts', 200, [
        { team: 'support', name: 'refund-answer', version: '2', system: 's', template: '{question}', variables: ['question'], used_by: ['support/refund-bot@v2'], created_at: '2026-12-06T10:00:00Z' },
      ])
      .install();
    renderRoutes(routes, '/prompts');
    expect(await screen.findByText('support/refund-bot@v2')).toBeInTheDocument();
    expect(screen.getByText('question')).toBeInTheDocument();
  });
});

describe('observability', () => {
  it('shows percentiles with n per key and model', async () => {
    stub()
      .on('GET', '/api/v1/observability', 200, {
        reachable: true,
        window: 'since the gateway started',
        totals: { n: 100, p50_s: 0.5, p95_s: 1.5, overhead_p95_s: 0.004, queue_wait_p95_s: null, rejected: 3 },
        rows: [{ key: 'support/bot', model: 'llama', n: 100, p50_s: 0.5, p95_s: 1.5, p99_s: 1.9, ttft_p95_s: null, tokens: 1500 }],
        rejections: [{ key: 'ci-runner', reason: 'rate_limit', count: 3 }],
        runs: { waiting: 0, running: 1 },
      })
      .install();
    renderRoutes(routes, '/observability');
    expect(await screen.findByText('0.50 s / 1.50 s')).toBeInTheDocument();
    expect(screen.getByText('4.0 ms')).toBeInTheDocument();
    expect(screen.getByText('3 rate_limit (ci-runner)')).toBeInTheDocument();
    expect(screen.getByText('support/bot')).toBeInTheDocument();
  });

  it('says when the gateway does not answer', async () => {
    stub().on('GET', '/api/v1/observability', 200, { reachable: false, window: 'x', totals: null, rows: [], rejections: [], runs: { waiting: 0, running: 0 } }).install();
    renderRoutes(routes, '/observability');
    expect(await screen.findByText('The gateway does not answer.')).toBeInTheDocument();
  });
});

describe('getting started', () => {
  it('ticks the steps from the data and links the next one', async () => {
    window.localStorage.clear();
    stub()
      .on('GET', '/api/v1/teams', 200, [{ slug: 'support', name: 'Support', members: {} }])
      .on('GET', '/api/v1/teams/support/agents', 200, [])
      .on('GET', '/api/v1/fleet', 200, [])
      .on('GET', '/api/v1/gates', 200, [])
      .install();
    renderRoutes(routes, '/fleet');
    expect(await screen.findByText('Getting started · 1 of 5 done')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /2\. Register an agent/ })).toHaveAttribute('href', '/agents');
    expect(screen.getByRole('link', { name: 'create a team' })).toBeInTheDocument();
  });
});

describe('help', () => {
  it('explains the release flow and the terms', async () => {
    stub().install();
    renderRoutes(routes, '/help');
    expect(await screen.findByRole('link', { name: '4. Gate' })).toHaveAttribute('href', '/gates');
    expect(screen.getByText(/the pessimistic end of the Wilson interval/)).toBeInTheDocument();
  });
});
