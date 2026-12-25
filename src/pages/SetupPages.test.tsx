import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { AppShell } from '../layout/AppShell';
import { FAILED_GATE, ME, RUN } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { GateRunPage } from './GateRunPage';
import { HelpPage } from './HelpPage';
import { LabPage } from './LabPage';
import { LabStatusPage } from './LabStatusPage';
import { AuditPage } from './AuditPage';
import { ProvidersPage } from './ProvidersPage';

const LABS = ['memory', 'prompt', 'rag', 'review', 'schema'];

function status(installed: string[]) {
  return {
    executor: 'celery',
    gateway: { reachable: true, egress_mode: 'allowlist', providers: ['groq', 'ollama'] },
    runs: { waiting: 0, running: 0 },
    labs: LABS.map((name) => ({ name, profile: `lab-${name}`, installed: installed.includes(name), healthy: installed.includes(name) })),
  };
}

const ADMIN = { ...ME, username: 'admin', is_admin: true, admin_permissions: ['audit.read', 'platform.admin'] };

const REPORT = {
  egress_mode: 'allowlist',
  allowlist: ['api.groq.com'],
  providers: [
    { name: 'groq', kind: 'openai_compat', local: false, host: 'api.groq.com', key_env: 'GROQ_API_KEY', key_set: true, allowed: true },
    { name: 'ollama', kind: 'ollama', local: true, host: 'ollama', key_env: '', key_set: false, allowed: true },
  ],
};

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/help', element: <HelpPage /> },
      { path: '/operate/labs', element: <LabStatusPage /> },
      { path: '/labs/:lab', element: <LabPage /> },
      { path: '/providers', element: <ProvidersPage /> },
      { path: '/audit', element: <AuditPage /> },
      { path: '/gates/:id', element: <GateRunPage /> },
    ],
  },
];

describe('installed labs', () => {
  it('hides the labs that the deployment does not run', async () => {
    new FetchStub()
      .on('GET', '/api/v1/me', 200, ME)
      .on('GET', '/api/v1/system/status', 200, status(['prompt']))
      .install();
    renderRoutes(routes, '/operate/labs');

    // The Labs page opens only the labs that run; the others tell how to start them.
    expect(await screen.findByRole('link', { name: 'Open the Prompt lab' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Open the RAG lab' })).not.toBeInTheDocument());
    expect(screen.getByText('make up STACK="… lab-rag"')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Operate' }));
    expect(within(nav).getByRole('link', { name: 'Teams' })).toBeInTheDocument();
    // The other pages of the area are the tabs of the System page.
    expect(within(nav).getByRole('link', { name: 'System' })).toHaveAttribute('href', '/checks');
    const tabs = screen.getByRole('navigation', { name: 'Operate pages' });
    expect(within(tabs).queryByRole('link', { name: 'Providers' })).not.toBeInTheDocument();
  });

  it('tells how to start a lab that does not run', async () => {
    new FetchStub()
      .on('GET', '/api/v1/me', 200, ME)
      .on('GET', '/api/v1/system/status', 200, status(['prompt']))
      .install();
    renderRoutes(routes, '/labs/review');

    expect(await screen.findByText('The review lab does not run in this deployment.')).toBeInTheDocument();
    expect(screen.getByText(/lab-review/)).toBeInTheDocument();
  });
});

describe('providers', () => {
  it('shows key status, changes the allowlist and saves prices', async () => {
    const stub = new FetchStub()
      .on('GET', '/api/v1/me', 200, ADMIN)
      .on('GET', '/api/v1/system/status', 200, status(LABS))
      .on('GET', '/api/v1/admin/providers', 200, REPORT)
      .on('GET', '/api/v1/admin/prices', 200, { prices: [{ provider: 'groq', input_per_million: 0.29, output_per_million: 0.59 }] })
      .on('PUT', '/api/v1/admin/egress', 200, { ...REPORT, allowlist: [] })
      .on('PUT', '/api/v1/admin/prices', 200, { prices: [] });
    stub.install();
    renderRoutes(routes, '/providers');

    const groq = (await screen.findByText('api.groq.com')).closest('tr')!;
    expect(within(groq).getByText('set in .env')).toBeInTheDocument();
    expect(screen.queryByText(/gsk_/)).not.toBeInTheDocument();
    const tabs = screen.getByRole('navigation', { name: 'Operate pages' });
    expect(within(tabs).getByRole('link', { name: 'Providers' })).toBeInTheDocument();

    fireEvent.click(within(groq).getByRole('button', { name: 'Block groq' }));
    await waitFor(() => expect(stub.requests.some((request) => request.method === 'PUT' && request.url.endsWith('/admin/egress'))).toBe(true));
    const egress = stub.requests.find((request) => request.url.endsWith('/admin/egress'))!;
    expect(await egress.clone().json()).toEqual({ allowlist: [], reason: '' });

    expect(await screen.findByLabelText('groq input price')).toHaveValue(0.29);
    fireEvent.change(screen.getByLabelText('ollama output price'), { target: { value: '1.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save prices' }));
    await waitFor(() => expect(stub.requests.some((request) => request.method === 'PUT' && request.url.endsWith('/admin/prices'))).toBe(true));
    const prices = stub.requests.find((request) => request.method === 'PUT' && request.url.endsWith('/admin/prices'))!;
    expect(await prices.clone().json()).toEqual({
      prices: [
        { provider: 'groq', input_per_million: 0.29, output_per_million: 0.59 },
        { provider: 'ollama', input_per_million: 0, output_per_million: 1.5 },
      ],
    });
  });
});

describe('speed and tokens', () => {
  it('shows TTFT, tokens per second and the tokens and cost of each model', async () => {
    const gate = {
      ...FAILED_GATE,
      summary: { ...FAILED_GATE.summary!, latency: { n: 40, p50: 0.61, p95: 1.71, tokens_per_s: 42.5, ttft_n: 40, ttft_p50: 0.12, ttft_p95: 0.3 } },
      usage: {
        models: [{ model: 'groq-qwen', provider: 'groq', calls: 80, prompt_tokens: 12000, completion_tokens: 3400, cost: 0.0055 }],
        prompt_tokens: 12000,
        completion_tokens: 3400,
        cost: 0.0055,
      },
    };
    new FetchStub()
      .on('GET', '/api/v1/me', 200, ME)
      .on('GET', '/api/v1/system/status', 200, status(LABS))
      .on('GET', '/api/v1/gates/7', 200, gate)
      .on('GET', '/api/v1/runs/run-7', 200, RUN)
      .install();
    renderRoutes(routes, '/gates/7');

    expect(await screen.findByText('Speed and tokens')).toBeInTheDocument();
    expect(screen.getByText('0.12 s / 0.30 s')).toBeInTheDocument();
    expect(screen.getByText('42.5')).toBeInTheDocument();
    const row = screen.getByText('groq-qwen').closest('tr')!;
    expect(within(row).getByText('12,000')).toBeInTheDocument();
    expect(within(row).getByText('0.0055')).toBeInTheDocument();
  });
});

describe('audit log', () => {
  it('shows 50 entries a page and asks for the older ones with before', async () => {
    const entries = Array.from({ length: 51 }, (_, index) => ({
      id: 200 - index,
      at: '2026-12-21T10:00:00Z',
      actor: 'admin',
      action: 'auth.login',
      target: `user:u${index}`,
      reason: '',
      detail: {},
    }));
    const stub = new FetchStub().on('GET', '/api/v1/me', 200, ADMIN).on('GET', '/api/v1/audit', 200, entries);
    stub.install();
    renderRoutes(routes, '/audit');

    expect(await screen.findByText('Page 1 · entries 1–50')).toBeInTheDocument();
    expect(screen.queryByText('user:u50')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Newer' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Older' }));
    await waitFor(() => expect(stub.requests.some((request) => request.url.includes('before=151'))).toBe(true));
    expect(await screen.findByText('Page 2 · entries 51–100')).toBeInTheDocument();
  });
});
