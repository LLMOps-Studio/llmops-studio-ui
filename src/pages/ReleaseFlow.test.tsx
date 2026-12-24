import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GateRun, Me, Version } from '../api/types';
import { AppShell } from '../layout/AppShell';
import { VersionSnippets } from '../release/VersionSnippets';
import { FAILED_GATE, ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { AgentDetailPage } from './AgentDetailPage';
import { latestPair } from './CompareVersionsCard';
import { GateComparePage } from './GateComparePage';
import { VersionFromRunPage } from './VersionFromRunPage';

const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };
const LEAD: Me = {
  ...ME,
  permissions: { support: ['agent.read', 'gate.read', 'gate.run', 'version.create', 'version.stage_candidate', 'version.promote'] },
};
const AGENT = { project: 'support', team: 'support', slug: 'refund-bot', type: 'rag', description: '', owner: null, on_call: '', production: 1, latest: 2 };
const BASE = '/api/v1/agents/refund-bot';
const SPEC = {
  model: 'llama3.2:3b',
  prompt: { name: 'refund', version: '1', system: 'Be short.', template: 'Q: {question}' },
  tools: [],
  params: { temperature: 0 },
};
const VERSION = (number: number, stage: Version['stage'], extra: Partial<Version> = {}): Version => ({
  ref: `support/refund-bot@v${number}`,
  number,
  content_hash: `${number}`.repeat(64),
  stage,
  spec: SPEC,
  created_by: 'lead',
  created_at: '2026-12-09T10:00:00Z',
  last_gate: 'PASS',
  can_roll_back: false,
  ...extra,
});
const GATE = (id: number, version: string, suite = 'rag@1', created_at = '2026-12-09T10:00:00Z'): GateRun => ({
  ...FAILED_GATE,
  id,
  version,
  suite,
  verdict: 'PASS',
  created_at,
});

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/agents/:project/:agent', element: <AgentDetailPage /> },
      { path: '/gates/compare', element: <GateComparePage /> },
      { path: '/runs/:runId/version', element: <VersionFromRunPage /> },
    ],
  },
];

function stub(versions: Version[]): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, LEAD)
    .on('GET', '/api/v1/system/status', 200, STATUS)
    .on('GET', '/api/v1/teams', 200, [{ slug: 'support', name: 'Support', members: {} }])
    .on('GET', '/api/v1/agents', 200, [AGENT])
    .on('GET', '/api/v1/models', 200, { models: ['llama3.2:3b'], reachable: true })
    .on('GET', '/api/v1/suites', 200, ['rag'])
    .on('GET', BASE, 200, AGENT)
    .on('GET', `${BASE}/versions`, 200, versions)
    .on('GET', `${BASE}/versions/1/gates`, 200, [GATE(5, 'support/refund-bot@v1')])
    .on('GET', `${BASE}/versions/2/gates`, 200, [GATE(9, 'support/refund-bot@v2')]);
}

describe('release flow on the agent page', () => {
  it('starts a gate against a chosen version', async () => {
    const fetch = stub([VERSION(2, 'candidate'), VERSION(1, 'production')]).on('POST', `${BASE}/versions/2/gates`, 202, GATE(11, 'support/refund-bot@v2'));
    fetch.install();
    renderRoutes(routes, `/agents/support/refund-bot?v=2`);

    await userEvent.click(await screen.findByRole('tab', { name: /Gates/ }));
    await userEvent.selectOptions(await screen.findByLabelText('Baseline'), '1');
    expect(screen.getByText('Compares with v1.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Run gate/ }));

    const post = fetch.requests.find((request) => request.method === 'POST')!;
    expect(await post.clone().json()).toMatchObject({ suite: 'rag', baseline: 1 });
  });

  it('asks for a decision note and shows the last decision', async () => {
    const decided = VERSION(2, 'production', {
      decision: { stage: 'production', by: 'admin', at: '2026-12-09T11:00:00Z', reason: 'incident fix', override: true },
    });
    const fetch = stub([VERSION(2, 'candidate', { last_gate: 'FAIL' }), VERSION(1, 'production')]).on('POST', `${BASE}/versions/2/stage`, 200, decided);
    fetch.install();
    renderRoutes(routes, `/agents/support/refund-bot?v=2`);

    await userEvent.click(await screen.findByRole('button', { name: 'Promote to production' }));
    const note = screen.getByLabelText('Decision note for production');
    expect(note).toBeRequired();
    await userEvent.type(note, 'incident fix');
    await userEvent.click(screen.getByRole('button', { name: /Confirm/ }));

    const post = fetch.requests.find((request) => request.method === 'POST')!;
    expect(await post.clone().json()).toEqual({ stage: 'production', reason: 'incident fix' });
  });

  it('shows the decision, the RAG parts and the export of a version', async () => {
    const version = VERSION(1, 'production', {
      spec: { ...SPEC, rag: { chunk_size: 200, chunk_overlap: 20, top_k: 2, embedder: 'chroma-default' }, corpus_ref: 'c'.repeat(64), judge: 'judge-model' },
      decision: { stage: 'production', by: 'admin', at: '2026-12-09T11:00:00Z', reason: 'incident fix', override: true },
    });
    stub([version]).install();
    renderRoutes(routes, `/agents/support/refund-bot?v=1`);

    expect((await screen.findAllByText('admin override')).length).toBeGreaterThan(0);
    expect(screen.getByText('incident fix')).toBeInTheDocument();
    expect(screen.getByText('chunk 200 / overlap 20 · top 2 · chroma-default')).toBeInTheDocument();
    expect(screen.getByText('judge-model')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /Versions/ }));
    expect(screen.getByLabelText('Export text')).toHaveTextContent('model="llama3.2:3b"');
    await userEvent.click(screen.getByRole('tab', { name: 'curl' }));
    expect(screen.getByLabelText('Export text')).toHaveTextContent('chat/completions');
  });

  it('compares the last gates of two versions', async () => {
    stub([VERSION(2, 'candidate'), VERSION(1, 'production')]).install();
    const { router } = renderRoutes(routes, `/agents/support/refund-bot?v=2`);

    await userEvent.click(await screen.findByRole('button', { name: 'Compare versions' }));
    expect(await screen.findByText('Gate #5 and gate #9, suite rag@1.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Compare versions/ }));
    const search = new URLSearchParams(router.state.location.search);
    expect([search.get('a'), search.get('b')]).toEqual(['5', '9']);
  });
});

describe('gate comparison', () => {
  it('shows the spec fields that differ and warns about different suites', async () => {
    new FetchStub()
      .on('GET', '/api/v1/me', 200, LEAD)
      .on('GET', '/api/v1/system/status', 200, STATUS)
      .on('GET', '/api/v1/gates/compare', 200, {
        a: GATE(5, 'support/refund-bot@v1'),
        b: GATE(9, 'support/refund-bot@v2', 'chat@1'),
        spec: [{ field: 'params.temperature', a: 0, b: 0.3 }],
        metrics: [{ node_id: 'gate', metric: 'verdict', a: { text: 'PASS' }, b: { text: 'FAIL' } }],
        warning: 'The gates ran different suites (rag@1, chat@1): their numbers are not comparable.',
      })
      .install();
    renderRoutes(routes, '/gates/compare?a=5&b=9');

    expect(await screen.findByRole('alert')).toHaveTextContent('different suites');
    const row = screen.getByText('params.temperature').closest('tr')!;
    expect(within(row).getByText('0.3')).toBeInTheDocument();
    expect(screen.getByText('changed')).toBeInTheDocument();
  });
});

describe('version from a run', () => {
  it('fills the form from the run and posts the RAG parts', async () => {
    const fetch = stub([])
      .on('GET', '/api/v1/runs/run-1/version-spec', 200, {
        run_id: 'run-1',
        spec: { model: 'llama3.2:3b', rag: { chunk_size: 200, chunk_overlap: 20, top_k: 2, embedder: 'chroma-default' }, corpus_ref: 'c'.repeat(64) },
        missing: ['prompt'],
        choices: { 'rag.chunk_size': [200, 400] },
      })
      .on('POST', `${BASE}/versions`, 201, { ...VERSION(3, 'dev'), created: true });
    fetch.install();
    const { router } = renderRoutes(routes, '/runs/run-1/version');

    expect(await screen.findByText('The run has no prompt: write it in the form.')).toBeInTheDocument();
    expect(screen.getByText(/several values of rag.chunk_size \(200, 400\)/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Agent'), 'support/refund-bot');
    expect(await screen.findByLabelText('Chunk size')).toHaveValue(200);
    await userEvent.click(screen.getByRole('button', { name: /Create version/ }));

    const post = fetch.requests.find((request) => request.method === 'POST')!;
    expect(await post.clone().json()).toMatchObject({
      model: 'llama3.2:3b',
      rag: { chunk_size: 200, chunk_overlap: 20, top_k: 2 },
      corpus_ref: 'c'.repeat(64),
    });
    await screen.findByText('support/refund-bot@v3 created.');
    // The agent page may add ?project= to the address; the version is v3.
    expect(new URLSearchParams(router.state.location.search).get('v')).toBe('3');
  });
});

describe('version export text', () => {
  const snippets = new VersionSnippets(VERSION(1, 'production'));

  it('writes YAML and JSON of the spec', () => {
    expect(snippets.yaml()).toContain('spec:\n  model: "llama3.2:3b"\n  prompt:\n    name: "refund"');
    expect(snippets.yaml()).toContain('  tools: []');
    expect(JSON.parse(snippets.json()).spec.model).toBe('llama3.2:3b');
    expect(snippets.fileName).toBe('support_refund-bot_v1');
  });

  it('writes a Python call with the system prompt and params', () => {
    const python = snippets.python();
    expect(python).toContain('model="llama3.2:3b",');
    expect(python).toContain('temperature=0,');
    expect(python).toContain('{"role": "system", "content": "Be short."}');
  });
});

describe('latest gate pair', () => {
  it('takes the newest finished gates with the same suite', () => {
    const a = [GATE(1, 'v1', 'rag@1', '2026-12-01T00:00:00Z'), GATE(2, 'v1', 'chat@1', '2026-12-02T00:00:00Z')];
    const b = [GATE(3, 'v2', 'rag@1'), { ...GATE(4, 'v2', 'chat@1'), verdict: null }];
    expect(latestPair(a, b)?.map((gate) => gate.id)).toEqual([1, 3]);
    expect(latestPair(a, [])).toBeNull();
  });
});
