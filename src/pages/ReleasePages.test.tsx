import { screen, within } from '@testing-library/react';
import { AppShell } from '../layout/AppShell';
import { FAILED_GATE, FLEET, ME, RUN } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { FleetPage } from './FleetPage';
import { GateRunPage } from './GateRunPage';

const STATUS = {
  executor: 'celery',
  gateway: { reachable: true, egress_mode: 'local-only', providers: ['ollama'] },
  runs: { waiting: 0, running: 1 },
};

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/fleet', element: <FleetPage /> },
      { path: '/gates/:id', element: <GateRunPage /> },
    ],
  },
];

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/me', 200, ME).on('GET', '/api/v1/system/status', 200, STATUS);
}

describe('fleet', () => {
  it('shows each version with the figures of its latest gate', async () => {
    stub().on('GET', '/api/v1/fleet', 200, FLEET).on('GET', '/api/v1/gates', 200, [FAILED_GATE]).install();
    renderRoutes(routes, '/fleet');

    const row = (await screen.findByText('support/triage@v2')).closest('tr')!;
    expect(within(row).getByText('candidate')).toBeInTheDocument();
    expect(within(row).getByText('60.0%')).toBeInTheDocument();
    expect(within(row).getByText('[44.6, 73.7] · n=40')).toBeInTheDocument();
    expect(within(row).getByText('0.61 s / 1.71 s')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: /FAIL/ })).toHaveAttribute('href', '/gates/7');
    expect(screen.getByText('Gateway · egress local-only')).toBeInTheDocument();
  });
});

describe('gate run', () => {
  it('explains a failed gate and lists its checks', async () => {
    stub().on('GET', '/api/v1/gates/7', 200, FAILED_GATE).on('GET', '/api/v1/runs/run-7', 200, RUN).install();
    renderRoutes(routes, '/gates/7');

    expect(await screen.findByText(/2 of 4 checks did not pass: Task accuracy, Task accuracy vs baseline/)).toBeInTheDocument();
    const check = screen.getByText('95% lower bound ≥ 70%').closest('tr')!;
    expect(within(check).getByText('FAIL')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Re-run/ })).toBeEnabled();
    expect(await screen.findByText('Workflow nodes (1)')).toBeInTheDocument();
  });

  it('shows the non-inferiority check and the resolved inputs', async () => {
    const summary = FAILED_GATE.summary!;
    const gate = {
      ...FAILED_GATE,
      summary: {
        ...summary,
        checks: summary.checks.map((check) =>
          check.kind === 'paired' ? { ...check, verdict: 'NOT_ENOUGH_DATA', observed: -0.08, threshold: -0.05, difference: -0.01, n_needed: 140 } : check,
        ),
      },
      resolved: {
        candidate: { name: 'fast', provider: 'ollama', upstream: 'llama3.2:3b', digest: 'sha256:a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72' },
        baseline: { name: 'llama3.2:3b', provider: 'ollama', upstream: 'llama3.2:3b', digest: 'sha256:a80c4f17acd5' },
        judge: null,
        dataset_sha256: 'd'.repeat(64),
        corpus_sha256: null,
        prompt_ref: 4,
      },
    };
    stub().on('GET', '/api/v1/gates/7', 200, gate).on('GET', '/api/v1/runs/run-7', 200, RUN).install();
    renderRoutes(routes, '/gates/7');

    expect(await screen.findByText('difference ≥ -5 points (one-sided lower bound)')).toBeInTheDocument();
    expect(screen.getByText('Observed difference -1.0 points · about 140 items would decide')).toBeInTheDocument();
    const candidate = screen.getByRole('cell', { name: 'Candidate' }).closest('tr')!;
    expect(within(candidate).getByText('llama3.2:3b')).toBeInTheDocument();
    expect(within(candidate).getByText('sha256:a80c4f17acd5')).toBeInTheDocument();
    expect(screen.getByText(/saved prompt version #4/)).toBeInTheDocument();
  });
});
