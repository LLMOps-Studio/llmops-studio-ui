import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
      { path: '/help/:topic', element: <HelpPage /> },
    ],
  },
];

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/me', 200, ME).on('GET', '/api/v1/system/status', 200, STATUS);
}

const WRITER = { ...ME, permissions: { support: [...ME.permissions.support, 'asset.write'] } };
const SHA1 = 'a1'.repeat(32);
const SHA2 = 'b2'.repeat(32);
const VERSION_1 = {
  id: 11,
  number: 1,
  sha256: SHA1,
  media_type: 'jsonl',
  size_bytes: 80,
  rows: 2,
  fields: ['question', 'label'],
  note: '',
  created_by: 'lead',
  created_at: '2026-12-08T10:00:00Z',
  used_by: ['support/refund-bot'],
};
const GOLDEN = { id: 3, project: 'personal', kind: 'dataset', name: 'refund-golden', description: '', created_at: '2026-12-08T10:00:00Z', latest: VERSION_1, versions: 1 };

describe('datasets', () => {
  it('lists the built-in files with hash and suites and shows a sample', async () => {
    stub()
      .on('GET', '/api/v1/datasets', 200, [
        { path: 'suites/chat.jsonl', items: 40, size_bytes: 10, sha256: 'abcdef0123456789'.padEnd(64, '0'), fields: ['question'], expected_field: 'label', suites: ['chat@1'] },
      ])
      .on('GET', '/api/v1/datasets/sample', 200, { path: 'suites/chat.jsonl', total: 40, rows: [{ id: 'refund-000', label: 'no' }] })
      .install();
    renderRoutes(routes, '/datasets?tab=built-in');
    expect(await screen.findByText('chat@1')).toBeInTheDocument();
    expect(screen.getByText('sha abcdef01…')).toBeInTheDocument();
    expect(await screen.findByText(/refund-000/)).toBeInTheDocument();
  });

  it('edits rows of a version and saves them as a new version', async () => {
    const fetch = new FetchStub()
      .on('GET', '/api/v1/me', 200, WRITER)
      .on('GET', '/api/v1/system/status', 200, STATUS)
      .on('GET', '/api/v1/suites', 200, ['chat'])
      .on('GET', '/api/v1/assets', 200, [GOLDEN])
      .on('GET', '/api/v1/assets/3', 200, { ...GOLDEN, history: [VERSION_1] })
      .on('GET', '/api/v1/assets/3/versions/1/rows', 200, {
        number: 1,
        total: 2,
        offset: 0,
        rows: [
          { question: 'Refund after 10 days?', label: 'yes' },
          { question: 'Refund after 90 days?', label: 'yes' },
        ],
      })
      .on('POST', '/api/v1/assets/3/rows', 201, { ...VERSION_1, id: 12, number: 2, sha256: SHA2, rows: 1, note: 'drop a wrong row', used_by: [], created: true });
    fetch.install();
    renderRoutes(routes, '/datasets');

    expect(await screen.findByText(/gates of support\/refund-bot/)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete row 2' }));
    await userEvent.type(screen.getByLabelText('Note'), 'drop a wrong row');
    await userEvent.click(screen.getByRole('button', { name: /Save as new version/ }));

    expect(await screen.findByText('Version 2 saved.')).toBeInTheDocument();
    const request = fetch.requests.find((item) => item.method === 'POST')!;
    expect(await request.clone().json()).toEqual({ rows: [{ question: 'Refund after 10 days?', label: 'yes' }], note: 'drop a wrong row' });
  });

  it('refuses a row that is not a JSON object before it is saved', async () => {
    new FetchStub()
      .on('GET', '/api/v1/me', 200, WRITER)
      .on('GET', '/api/v1/system/status', 200, STATUS)
      .on('GET', '/api/v1/suites', 200, [])
      .on('GET', '/api/v1/assets', 200, [GOLDEN])
      .on('GET', '/api/v1/assets/3', 200, { ...GOLDEN, history: [VERSION_1] })
      .on('GET', '/api/v1/assets/3/versions/1/rows', 200, { number: 1, total: 1, offset: 0, rows: [{ question: 'q', label: 'yes' }] })
      .install();
    renderRoutes(routes, '/datasets');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit row 1' }));
    const editor = screen.getByLabelText('Row 1 JSON');
    await userEvent.clear(editor);
    await userEvent.type(editor, '[[1]');
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(screen.getByText('A row must be a JSON object.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save as new version/ })).toBeDisabled();
  });

  it('hides editing from a user without asset.write', async () => {
    stub()
      .on('GET', '/api/v1/assets', 200, [GOLDEN])
      .on('GET', '/api/v1/assets/3', 200, { ...GOLDEN, history: [VERSION_1] })
      .on('GET', '/api/v1/assets/3/versions/1/rows', 200, { number: 1, total: 1, offset: 0, rows: [{ question: 'q', label: 'yes' }] })
      .install();
    renderRoutes(routes, '/datasets');
    expect(await screen.findByText(/"question":"q"/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit row 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Upload/ })).not.toBeInTheDocument();
  });
});

const PROMPT_V1 = { number: 1, system: 'Be brief.', template: '{question}', variables: ['question'], content_hash: 'h1', note: '', created_by: 'lead', created_at: '2026-12-06T10:00:00Z', used_by: ['support/refund-bot@v1'] };
const PROMPT_V2 = { ...PROMPT_V1, number: 2, template: 'Answer: {question}', content_hash: 'h2', note: 'shorter', used_by: [] };
const PROMPT = { id: 5, project: 'personal', name: 'refund-answer', description: '', created_at: '2026-12-06T10:00:00Z', latest: PROMPT_V2, versions: 2 };

describe('prompts', () => {
  it('shows the next step when there are none', async () => {
    stub().on('GET', '/api/v1/prompts', 200, []).on('GET', '/api/v1/prompts/in-use', 200, []).install();
    renderRoutes(routes, '/prompts');
    expect(await screen.findByText('No saved prompts yet.')).toBeInTheDocument();
  });

  it('lists saved prompts with their versions and users', async () => {
    stub()
      .on('GET', '/api/v1/prompts', 200, [PROMPT])
      .on('GET', '/api/v1/prompts/5', 200, { ...PROMPT, history: [PROMPT_V2, PROMPT_V1] })
      .on('GET', '/api/v1/prompts/in-use', 200, [])
      .install();
    renderRoutes(routes, '/prompts');
    // v2 shows first; v1 is used by an agent version.
    expect(await screen.findByText('· shorter')).toBeInTheDocument();
    expect(screen.getByText('no agent version')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'v1' }));
    expect(screen.getByRole('link', { name: 'support/refund-bot@v1' })).toHaveAttribute('href', '/agents/support/refund-bot?v=1');
    expect(screen.queryByRole('button', { name: /Save version/ })).not.toBeInTheDocument();
  });

  it('shows the line diff of two versions', async () => {
    stub()
      .on('GET', '/api/v1/prompts', 200, [PROMPT])
      .on('GET', '/api/v1/prompts/5', 200, { ...PROMPT, history: [PROMPT_V2, PROMPT_V1] })
      .on('GET', '/api/v1/prompts/in-use', 200, [])
      .on('GET', '/api/v1/prompts/5/diff', 200, {
        base: 1,
        head: 2,
        system: [],
        template: [
          { op: '-', text: 'Answer yes or no.' },
          { op: '+', text: 'Answer: {question}' },
        ],
      })
      .install();
    renderRoutes(routes, '/prompts');
    expect(await screen.findByText('Diff v1 → v2')).toBeInTheDocument();
    expect(await screen.findByText(/\+ Answer: \{question\}/)).toHaveClass('text-pass');
    expect(screen.getByText(/- Answer yes or no\./)).toHaveClass('text-fail');
    expect(within(screen.getByRole('main')).queryByText('System')).not.toBeInTheDocument();
  });

  it('saves an edit as a new version', async () => {
    const fetch = new FetchStub()
      .on('GET', '/api/v1/me', 200, WRITER)
      .on('GET', '/api/v1/system/status', 200, STATUS)
      .on('GET', '/api/v1/prompts', 200, [PROMPT])
      .on('GET', '/api/v1/prompts/5', 200, { ...PROMPT, history: [PROMPT_V2, PROMPT_V1] })
      .on('GET', '/api/v1/prompts/in-use', 200, [])
      .on('POST', '/api/v1/prompts/5/versions', 201, { ...PROMPT_V2, number: 3, created: true });
    fetch.install();
    renderRoutes(routes, '/prompts');
    await screen.findByText('· shorter');
    const templates = screen.getAllByLabelText('Template');
    await userEvent.type(templates[0], ' Cite the policy.');
    await userEvent.click(screen.getByRole('button', { name: /Save version/ }));
    expect(await screen.findByText('refund-answer v3 saved.')).toBeInTheDocument();
    const request = fetch.requests.find((item) => item.method === 'POST')!;
    expect(await request.clone().json()).toMatchObject({ template: 'Answer: {question} Cite the policy.' });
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
    expect(await screen.findByText('1.50 s')).toBeInTheDocument();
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
      .on('GET', '/api/v1/agents', 200, [])
      .on('GET', '/api/v1/fleet', 200, [])
      .on('GET', '/api/v1/gates', 200, [])
      .install();
    renderRoutes(routes, '/fleet');
    // The header names the next step; the tour item of the ? menu opens the card.
    expect(await screen.findByRole('link', { name: 'next: register an agent' })).toHaveAttribute('href', '/agents');
    expect(screen.queryByText('Getting started · 1 of 5 done')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    fireEvent.click(screen.getByRole('button', { name: 'Take the 5-step tour again' }));
    expect(await screen.findByText('Getting started · 1 of 5 done')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /2\. Register an agent/ })).toHaveAttribute('href', '/agents');
    expect(screen.getByRole('link', { name: /1\. Choose a project/ })).toHaveAttribute('href', '/projects');
    expect(screen.getByRole('link', { name: 'register an agent' })).toBeInTheDocument();
  });
});

describe('help', () => {
  it('explains the release flow and the terms', async () => {
    stub().install();
    renderRoutes(routes, '/help/words');
    expect(await screen.findByRole('link', { name: 'Why PASS or FAIL' })).toHaveAttribute('href', '/help/pass');
    expect(screen.getByText(/the pessimistic end of the Wilson interval/)).toBeInTheDocument();
  });

  it('lets the reader change the answers and see the verdict', async () => {
    stub().install();
    renderRoutes(routes, '/help/pass');
    // 36 of 40 right clears the limit; five more wrong answers do not.
    expect(await screen.findByText('36 of 40 right')).toBeInTheDocument();
    expect(screen.getByText('PASS')).toBeInTheDocument();
    for (const number of [1, 2, 3, 6, 7]) await userEvent.click(screen.getByRole('button', { name: `Question ${number}` }));
    expect(screen.getByText('31 of 40 right')).toBeInTheDocument();
    expect(screen.getByText('FAIL')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: '10 rows' }));
    expect(screen.getByText('NOT ENOUGH DATA')).toBeInTheDocument();
  });
});
