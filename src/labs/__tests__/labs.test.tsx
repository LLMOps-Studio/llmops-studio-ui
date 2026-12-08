import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FetchStub, renderRoutes } from '../../test/render';
import { MemoryLab } from '../MemoryLab';
import { PromptLab } from '../PromptLab';
import { RagLab } from '../RagLab';
import { ReviewLab } from '../ReviewLab';
import { SchemaLab } from '../SchemaLab';
import { parseNumbers } from '../format';
import { SchemaChecker } from '../schemaCheck';

const MODELS = { models: ['llama3.2:3b'], reachable: true };

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/models', 200, MODELS);
}

function lastBody(fetch: FetchStub, path: string): Promise<Record<string, unknown>> {
  const request = [...fetch.requests].reverse().find((item) => new URL(item.url).pathname === path)!;
  return request.clone().json();
}

describe('lab shell', () => {
  it('links the API docs and the Studio node', async () => {
    stub().on('POST', '/review', 200, {}).install();
    renderRoutes([{ path: '/', element: <ReviewLab /> }], '/');
    expect(screen.getByRole('link', { name: /API docs/ })).toHaveAttribute('href', 'http://localhost:8005/docs');
    expect(screen.getByRole('link', { name: /Open as Studio node/ })).toHaveAttribute('href', '/studio?add=code_review');
    expect(screen.getByText('LAB_ONLY=review')).toBeInTheDocument();
  });
});

describe('review lab', () => {
  it('shows tool findings by line, the agent steps and the summary', async () => {
    const fetch = stub().on('POST', '/review', 200, {
      review: 'Block this change.',
      model: 'llama3.2:3b',
      findings: [{ severity: 'medium', agent: 'security', line: 5, rule: 'B608', message: 'Possible SQL injection.' }],
      steps: [
        { agent: 'security', findings: 1, seconds: 0.12, error: null },
        { agent: 'supervisor', findings: 1, seconds: 13.3, error: null },
      ],
    });
    fetch.install();
    renderRoutes([{ path: '/', element: <ReviewLab /> }], '/');
    await screen.findByRole('option', { name: 'llama3.2:3b' });
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'llama3.2:3b');
    await userEvent.click(screen.getByRole('button', { name: /Run multi-agent review/ }));

    const row = (await screen.findByText(/Possible SQL injection/)).closest('tr')!;
    expect(within(row).getByText('5')).toBeInTheDocument();
    expect(screen.getByText('1 finding · 0.12 s')).toBeInTheDocument();
    expect(screen.getByText('Block this change.')).toBeInTheDocument();
    expect((await lastBody(fetch, '/review')).model).toBe('llama3.2:3b');
  });

  it('says so when the lab does not answer', async () => {
    stub().install();
    vi.stubGlobal('fetch', async (input: Request) => {
      if (new URL(input.url).port === '8005') throw new TypeError('Failed to fetch');
      return new Response(JSON.stringify(MODELS), { status: 200 });
    });
    renderRoutes([{ path: '/', element: <ReviewLab /> }], '/');
    await userEvent.click(screen.getByRole('button', { name: /Run multi-agent review/ }));
    expect(await screen.findByText(/does not answer\. Is it running\?/)).toBeInTheDocument();
  });
});

describe('prompt lab', () => {
  const VERSIONS = [
    { version: 'v1', name: 'support_agent', description: '', input_variables: ['context', 'question'], template: 'A {context} {question}', source: 'builtin' },
    { version: 'v2', name: 'support_agent', description: '', input_variables: ['context', 'question'], template: 'B {context} {question}', source: 'builtin' },
  ];

  it('runs the stored version five times and shows how many outputs match', async () => {
    const fetch = stub()
      .on('GET', '/prompts', 200, VERSIONS)
      .on('GET', '/leaderboard', 200, [])
      .on('GET', '/diff', 200, { base: 'v1', head: 'v2', lines: [{ op: '-', text: 'A' }, { op: '+', text: 'B' }] })
      .on('POST', '/run', 200, { outputs: ['No.', 'No.', 'No.', 'No.', 'Yes.'], identical: 4, latency_p50_s: 0.71, model: 'llama3.2:3b' });
    fetch.install();
    renderRoutes([{ path: '/', element: <PromptLab /> }], '/');

    await userEvent.click(await screen.findByRole('button', { name: /Run 5×/ }));
    expect(await screen.findByText('4 / 5 identical')).toBeInTheDocument();
    expect(await lastBody(fetch, '/run')).toMatchObject({ version: 'v2', repeats: 5 });
    expect(screen.getByText('No scores yet.')).toBeInTheDocument();
    expect(await screen.findByText('+ B')).toBeInTheDocument();
  });

  it('runs an edited template as text and saves it to the prompt store', async () => {
    const saved = {
      id: 7,
      project: 'personal',
      name: 'rag-answer',
      description: '',
      created_at: '2026-12-08T10:00:00Z',
      versions: 1,
      latest: { number: 1, system: '', template: 'B {context} {question} Be short.', variables: ['context', 'question'], content_hash: 'h', note: '', created_by: 'admin', created_at: '2026-12-08T10:00:00Z' },
    };
    const fetch = stub()
      .on('GET', '/prompts', 200, VERSIONS)
      .on('GET', '/leaderboard', 200, [])
      .on('GET', '/diff', 200, { base: 'v1', head: 'v2', lines: [] })
      .on('POST', '/run', 200, { outputs: ['x'], identical: 1, latency_p50_s: 0.5, model: 'm' })
      .on('GET', '/api/v1/prompts', 200, [])
      .on('POST', '/api/v1/prompts', 201, { ...saved, history: [saved.latest] });
    fetch.install();
    renderRoutes([{ path: '/', element: <PromptLab /> }], '/');
    const template = await screen.findByLabelText('Template');
    await userEvent.type(template, ' Be short.');
    await userEvent.click(screen.getByRole('button', { name: /Run once/ }));
    await screen.findByText('1 / 1 identical');
    const body = await lastBody(fetch, '/run');
    expect(body.version).toBeUndefined();
    expect(body.template).toBe('B {context} {question} Be short.');

    await userEvent.click(screen.getByRole('button', { name: /Save to Prompts/ }));
    expect(await screen.findByText(/Saved as rag-answer v1 in Prompts/)).toBeInTheDocument();
    const post = fetch.requests.find((request) => request.method === 'POST' && new URL(request.url).pathname === '/api/v1/prompts')!;
    expect(await post.clone().json()).toMatchObject({ name: 'rag-answer', template: 'B {context} {question} Be short.' });
    expect(fetch.requests.some((request) => request.method === 'POST' && new URL(request.url).pathname === '/prompts')).toBe(false);
  });
});

describe('schema lab', () => {
  it('extracts with the built schema and checks the output against it', async () => {
    const fetch = stub().on('POST', '/extract', 200, {
      extracted_data: { customer: 'Dana Kim', priority: 'urgent', order_id: 'ORD-88213' },
      model: 'llama3.2:3b',
      latency_s: 0.48,
    });
    fetch.install();
    renderRoutes([{ path: '/', element: <SchemaLab /> }], '/');
    await userEvent.click(screen.getByRole('button', { name: /Extract/ }));

    expect(await screen.findByText('Wrong or missing: priority')).toBeInTheDocument();
    const body = await lastBody(fetch, '/extract');
    expect(body.schema_fields).toContainEqual(expect.objectContaining({ name: 'priority', type: 'enum', enum_values: ['low', 'medium', 'high'] }));
  });

  it('shows the empty-input refusal rate with its interval', async () => {
    stub()
      .on('POST', '/probe/empty-input', 200, {
        model: 'm',
        n: 2,
        refused: 1,
        refusal_rate: 0.5,
        ci_lower: 0.095,
        ci_upper: 0.905,
        samples: [
          { input: '', outcome: 'refused', output: {}, error: null },
          { input: 'N/A', outcome: 'invented', output: { customer: 'John Doe' }, error: null },
        ],
      })
      .install();
    renderRoutes([{ path: '/', element: <SchemaLab /> }], '/');
    await userEvent.click(screen.getByRole('button', { name: /Empty-input probe/ }));
    expect(await screen.findByText('50.0% [9.5, 90.5]')).toBeInTheDocument();
    expect(screen.getByText('invents data')).toBeInTheDocument();
  });

  it('checks types and allowed values', () => {
    const checker = new SchemaChecker([
      { name: 'n', type: 'integer', description: '', required: true },
      { name: 'p', type: 'enum', description: '', required: true, enum_values: ['low'] },
    ]);
    expect(checker.check({ n: 2, p: 'low' }).wrong).toEqual([]);
    expect(checker.check({ n: 2.5 }).wrong).toEqual(['n', 'p']);
  });
});

describe('memory lab', () => {
  it('chats, shows saved facts and sends feedback', async () => {
    const fetch = stub()
      .on('POST', '/chat', 200, { response: 'Nice to meet you, Elif.', session_id: 's', saved_fact: 'name = Elif', recalled_facts: [] })
      .on('POST', '/feedback', 200, { id: 1, session_id: 's', rating: 1 });
    fetch.install();
    renderRoutes([{ path: '/', element: <MemoryLab /> }], '/');
    await userEvent.click(screen.getByRole('button', { name: /Send/ }));

    expect(await screen.findByText('Nice to meet you, Elif.')).toBeInTheDocument();
    expect(screen.getByText('name = Elif')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Accurate/ }));
    expect(await lastBody(fetch, '/feedback')).toMatchObject({ rating: 1, ai_response: 'Nice to meet you, Elif.' });
  });

  it('warns that a small n gives a wide interval', async () => {
    stub()
      .on('POST', '/consistency', 200, {
        turn_results: [{ scenario_name: 'name', turn_index: 2, message: 'What is my name?', response: 'Elif', expected_facts: ['Elif'], consistent: true }],
        consistent_count: 3,
        total_recall_turns: 3,
        consistency_rate: 1,
        consistency_rate_ci_lower: 0.439,
        consistency_rate_ci_upper: 1,
      })
      .install();
    renderRoutes([{ path: '/', element: <MemoryLab /> }], '/');
    await userEvent.click(screen.getByRole('button', { name: /Run consistency suite/ }));
    expect(await screen.findByText('100.0% [43.9, 100.0]')).toBeInTheDocument();
    expect(screen.getByText(/A small n gives a wide interval/)).toBeInTheDocument();
  });
});

describe('rag lab', () => {
  it('runs the grid and marks the best configuration', async () => {
    const row = (size: number, quality: number, pareto: boolean) => ({
      run_name: `chunk_${size}`,
      chunk_size: size,
      chunk_overlap: 20,
      model: 'llama3.2:3b',
      latency_p50: 0.6,
      latency_p95: 1.4,
      latency_p99: 1.6,
      latency_n: 2,
      avg_faithfulness: quality,
      avg_relevance: quality,
      vram_mb: 0,
      quality,
      pareto,
    });
    const fetch = stub().on('POST', '/benchmark', 200, { experiment_name: 'x', best_run: 'chunk_400', results: [row(200, 0.7, false), row(400, 0.9, true)] });
    fetch.install();
    renderRoutes([{ path: '/', element: <RagLab /> }], '/');
    const run = screen.getByRole('button', { name: /Run grid · 2 configs/ });
    expect(run).toBeDisabled();
    await screen.findByRole('option', { name: 'llama3.2:3b' });
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'llama3.2:3b');
    await userEvent.click(run);

    // The best configuration is a KPI and the top row of the leaderboard.
    expect(await screen.findAllByText('400 / 20')).toHaveLength(2);
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('400 / 20');
    expect(await lastBody(fetch, '/benchmark')).toMatchObject({ chunk_sizes: [200, 400], chunk_overlaps: [20], models: ['llama3.2:3b'] });
  });

  it('parses the number lists', () => {
    expect(parseNumbers('200, 400,')).toEqual([200, 400]);
    expect(parseNumbers('a, -1, 2.5, 0')).toEqual([0]);
  });
});
