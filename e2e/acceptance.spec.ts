import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DemoSession } from './DemoSession';
import { GateRows } from './GateRows';

/**
 * Stage 1 acceptance steps that the demo script does not cover: the labs
 * of the deployment and the Providers page (M1), RAG as separate steps
 * (M6), the code review gate (M8), and speed and tokens of a gate (M10).
 * Run it after demo.spec.ts: M10 reads the gates that the demo made.
 */
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';
const RUN_TIMEOUT_MS = Number(process.env.E2E_GATE_TIMEOUT_S ?? 600) * 1000;

const CORPUS = [
  'Refund policy of Acme Cloud.',
  'A customer gets a full refund within 14 days of the purchase.',
  'After 14 days there is no refund.',
  'Return shipping is paid by the shop.',
  'Refunds go back to the original card in 5 business days.',
].join('\n');
const QUESTIONS = [
  { id: 'q1', question: 'Within how many days is a full refund possible?' },
  { id: 'q2', question: 'Who pays the return shipping?' },
  { id: 'q3', question: 'How long until the money is back on the card?' },
];

class Api {
  constructor(private readonly request: APIRequestContext, private readonly page: Page) {}

  private async csrf(): Promise<string> {
    const cookies = await this.page.context().cookies();
    return cookies.find((cookie) => cookie.name === 'studio_csrf')?.value ?? '';
  }

  async post(path: string, data: unknown) {
    const response = await this.request.post(path, { data, headers: { 'X-CSRF-Token': await this.csrf() } });
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async upload(kind: 'dataset' | 'corpus', name: string, filename: string, mimeType: string, text: string) {
    const response = await this.request.post('/api/v1/assets', {
      headers: { 'X-CSRF-Token': await this.csrf() },
      multipart: { kind, name, file: { name: filename, mimeType, buffer: Buffer.from(text) } },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    const asset = await response.json();
    return asset.history[0].sha256 as string;
  }

  async get(path: string) {
    const response = await this.request.get(path);
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async waitForRun(runId: string) {
    let run = await this.get(`/api/v1/runs/${runId}`);
    const deadline = Date.now() + RUN_TIMEOUT_MS;
    while (run.status === 'running' && Date.now() < deadline) {
      await this.page.waitForTimeout(3000);
      run = await this.get(`/api/v1/runs/${runId}`);
    }
    return run;
  }
}

test.describe.configure({ mode: 'serial' });

test.describe('stage 1 acceptance', () => {
  test.skip(!ADMIN_PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

  test('M1: labs of the deployment, providers page', async ({ page }) => {
    const session = new DemoSession(page);
    await session.signIn(ADMIN, ADMIN_PASSWORD);
    expect(session.firstSignInShowedHelp).toBe(true);

    const status = await new Api(page.request, page).get('/api/v1/system/status');
    const labs = Object.fromEntries(status.labs.map((lab: { name: string; installed: boolean }) => [lab.name, lab.installed]));
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const [name, link] of [['rag', 'RAG'], ['prompt', 'Prompt'], ['review', 'Review']] as const) {
      await expect(nav.getByRole('link', { name: link, exact: true })).toHaveCount(labs[name] ? 1 : 0);
    }

    await session.open('Providers', 'Providers');
    const groq = page.getByRole('row').filter({ hasText: 'api.groq.com' });
    await expect(groq).toContainText(/set \(GROQ_API_KEY\)|not set \(GROQ_API_KEY\)/);
    await expect(page.getByText(/gsk_/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save prices' })).toBeVisible();
  });

  test('M6: retrieve, generate and faithfulness with a judge you pick', async ({ page }) => {
    const session = new DemoSession(page);
    await session.signIn(ADMIN, ADMIN_PASSWORD);
    const api = new Api(page.request, page);
    const stamp = Date.now().toString(36);
    const corpus = await api.upload('corpus', `refund-policy-${stamp}`, 'policy.txt', 'text/plain', CORPUS);
    const dataset = await api.upload(
      'dataset',
      `refund-questions-${stamp}`,
      'questions.jsonl',
      'application/json',
      QUESTIONS.map((row) => JSON.stringify(row)).join('\n'),
    );
    const edge = (source: string, target: string) => {
      const [sourceNode, sourcePort] = source.split('.');
      const [targetNode, targetPort] = target.split('.');
      return { source: sourceNode, source_port: sourcePort, target: targetNode, target_port: targetPort };
    };
    const accepted = await api.post('/api/v1/runs', {
      workflow: {
        name: `rag steps ${stamp}`,
        nodes: [
          { id: 'questions', type: 'dataset_loader', config: { sha256: dataset, fields: ['question'] } },
          { id: 'retrieve', type: 'retrieve', config: { corpus_sha256: corpus, chunk_size: 120, chunk_overlap: 20, top_k: 2 } },
          { id: 'model', type: 'model_ref', config: { alias: MODEL, max_tokens: 128 } },
          {
            id: 'prompt',
            type: 'prompt_template',
            config: { name: 'rag-answer', template: 'Answer from the context only.\nContext: {context}\nQuestion: {question}' },
          },
          { id: 'generate', type: 'generate', config: { concurrency: 2 } },
          { id: 'faithful', type: 'faithfulness', config: { judge_model: MODEL, concurrency: 2 } },
        ],
        edges: [
          edge('questions.dataset', 'retrieve.dataset'),
          edge('retrieve.dataset', 'generate.dataset'),
          edge('model.model', 'generate.model'),
          edge('prompt.prompt', 'generate.prompt'),
          edge('generate.predictions', 'faithful.predictions'),
          edge('retrieve.dataset', 'faithful.dataset'),
        ],
      },
    });

    const run = await api.waitForRun(accepted.run_id);
    expect(run.status, JSON.stringify(run.nodes.map((n: { node_id: string; error_message: string | null }) => [n.node_id, n.error_message]))).toBe('succeeded');
    const faithful = run.nodes.find((node: { node_id: string }) => node.node_id === 'faithful');
    expect(faithful.outputs.rate.n).toBe(QUESTIONS.length);
    const retrieved = run.nodes.find((node: { node_id: string }) => node.node_id === 'retrieve');
    expect(retrieved.outputs.dataset.items[0].fields.context).toContain('refund');
    expect(run.usage.models.some((model: { calls: number }) => model.calls >= QUESTIONS.length)).toBe(true);

    await page.goto(`/studio?run=${accepted.run_id}`);
    await expect(page.getByText(/tokens in/)).toBeVisible();
  });

  test('M8: a code reviewer passes or fails the code gate on 50 snippets', async ({ page }) => {
    const session = new DemoSession(page);
    await session.signIn(ADMIN, ADMIN_PASSWORD);
    const api = new Api(page.request, page);
    const agent = `reviewer-${Date.now().toString(36)}`;
    await api.post('/api/v1/agents?project=support', { slug: agent, type: 'code' });
    const version = await api.post(`/api/v1/agents/${agent}/versions?project=support`, {
      model: MODEL,
      prompt: { name: 'review-rules', template: 'Report every input that reaches a shell, a file path, a URL or a parser.' },
    });
    const rows = await GateRows.apply([ADMIN, ADMIN_PASSWORD], 'support', agent, 'code');
    const gate = await api.post(`/api/v1/agents/${agent}/versions/${version.number}/gates?project=support`, { baseline: null });

    await page.goto(`/gates/${gate.id}`);
    await expect(page.getByText(/checks passed|checks did not pass|stopped with an error/)).toBeVisible({ timeout: RUN_TIMEOUT_MS });
    const record = await api.get(`/api/v1/gates/${gate.id}`);
    expect(record.suite).toBe('code@1');
    // The mock model writes no review JSON: the review lab refuses its answer
    // and the gate stops with an error. The rates need a real model.
    if (MODEL === 'mock') {
      expect(record.verdict).toBe('ERROR');
      return;
    }
    const rates = Object.fromEntries(record.summary.rates.map((rate: { name: string; n: number }) => [rate.name, rate]));
    // The 50 snippets have 36 unsafe lines; a small set has its own count.
    const lines = rows ? rows.reduce((sum, row) => sum + String(row.security_lines).split(',').filter(Boolean).length, 0) : 36;
    expect(rates.security_recall.n).toBe(lines);
    await expect(page.getByText('Security recall').first()).toBeVisible();
    await expect(page.getByText('Finding precision').first()).toBeVisible();
  });

  test('M10: a gate shows the resolved model, speed and tokens', async ({ page }) => {
    const session = new DemoSession(page);
    await session.signIn(ADMIN, ADMIN_PASSWORD);
    const api = new Api(page.request, page);
    const gates: { id: number; summary: { latency: { ttft_n: number } | null } | null; resolved: unknown }[] = await api.get('/api/v1/gates?limit=50');
    const gate = gates.find((item) => item.resolved && (item.summary?.latency?.ttft_n ?? 0) > 0);
    expect(gate, 'run demo.spec.ts first: it makes gates of this build').toBeTruthy();

    await page.goto(`/gates/${gate!.id}`);
    await expect(page.getByText('Speed and tokens')).toBeVisible();
    await expect(page.getByText(/Time to first token p50 \/ p95 \(n=\d+\)/)).toBeVisible();
    await expect(page.getByRole('cell', { name: MODEL }).first()).toBeVisible();
    await expect(page.getByText('Resolved inputs')).toBeVisible();
  });
});
