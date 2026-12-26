import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { MainNav } from './MainNav';
import { execFileSync } from 'node:child_process';
import { DemoSession } from './DemoSession';
import { GateRows } from './GateRows';

/**
 * Stage 2 acceptance (N1-N6): one person with two projects, agent
 * datasets, and golden set rows from trace files. Run it after
 * demo.spec.ts: N6 reads the demo team's agent.
 *
 * E2E_PLATFORM_DIR (the evenbeam-platform folder) also runs the evenbeam CLI in
 * the studio-core container (N6); COMPOSE_PROJECT_NAME selects the stack.
 */
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';
const GATE_TIMEOUT_MS = Number(process.env.E2E_GATE_TIMEOUT_S ?? 600) * 1000;
const PLATFORM_DIR = process.env.E2E_PLATFORM_DIR ?? '';

// Names with a stamp, so the spec can run again on the same stack.
const STAMP = Date.now().toString(36);
const ELIF = `elif-${STAMP}`;
const ELIF_PASSWORD = 'elif-password-1234';
const DOCS = `docs-rag-${STAMP}`;
const BOT_A = `support-bot-${STAMP}`;
const BOT_B = `docs-bot-${STAMP}`;
const ONLY_A = `only-personal-${STAMP}`;
const FLOW_A = `rows-${STAMP}`;
// Same name in both projects (N2).
const GOLDEN = 'golden';
const PROMPT = 'answer';

const QUESTIONS = (prefix: string) =>
  [
    { question: `${prefix}: Can I get a refund on day 3 with 20 API calls?`, label: 'yes' },
    { question: `${prefix}: Can I get a refund on day 30 with 10 API calls?`, label: 'no' },
  ]
    .map((row) => JSON.stringify(row))
    .join('\n');

/** Trace files as Langfuse, an OTel collector and a plain JSONL write them. */
class TraceFiles {
  static langfuse(): string {
    const trace = (id: string, question: string, output: string, expected?: string) => ({
      id: `${id}-${STAMP}`,
      name: 'docs-answer',
      timestamp: '2026-12-15T10:00:00.000Z',
      input: { messages: [{ role: 'system', content: 'Answer from the docs.' }, { role: 'user', content: question }] },
      output,
      metadata: expected === undefined ? {} : { expected },
    });
    return JSON.stringify([
      trace('lf-1', `How do I rotate an API key? (${STAMP})`, 'Settings, then Keys.', 'yes'),
      trace('lf-2', `Is there a free plan? (${STAMP})`, 'Yes, up to 1000 calls.', 'yes'),
      trace('lf-3', `Do you sell my data? (${STAMP})`, 'I am not sure.', 'no'),
      trace('lf-4', `asdf (${STAMP})`, 'Sorry?', 'no'),
      trace('lf-5', `Can I export my traces? (${STAMP})`, 'Yes, as JSON.'),
    ]);
  }

  static otel(): string {
    const attribute = (key: string, value: string) => ({ key, value: { stringValue: value } });
    const span = (id: string, question: string, answer: string) => ({
      traceId: `otel-${STAMP}`,
      spanId: id,
      name: `chat ${MODEL}`,
      startTimeUnixNano: '1765800000000000000',
      attributes: [
        attribute('gen_ai.operation.name', 'chat'),
        attribute('gen_ai.request.model', MODEL),
        attribute('gen_ai.input.messages', JSON.stringify([{ role: 'user', parts: [{ type: 'text', content: question }] }])),
        attribute('gen_ai.output.messages', JSON.stringify([{ role: 'assistant', parts: [{ type: 'text', content: answer }] }])),
      ],
    });
    return JSON.stringify({
      resourceSpans: [
        {
          scopeSpans: [
            {
              spans: [
                span('s1', `Refund on day 2 with 3 calls? (${STAMP})`, 'yes'),
                span('s2', `Refund on day 40? (${STAMP})`, 'no'),
                { spanId: 'http', name: 'POST /v1/chat', attributes: [attribute('http.method', 'POST')] },
              ],
            },
          ],
        },
      ],
    });
  }

  static jsonl(): string {
    return [
      { id: `j1-${STAMP}`, question: `Refund on day 1? (${STAMP})`, label: 'yes' },
      { id: `j2-${STAMP}`, question: `Refund on day 99? (${STAMP})`, label: 'no' },
    ]
      .map((row) => JSON.stringify(row))
      .join('\n');
  }
}

/** API calls with the session of a page (cookie and CSRF token). */
class Api {
  constructor(
    private readonly request: APIRequestContext,
    private readonly page: Page,
  ) {}

  private async csrf(): Promise<Record<string, string>> {
    const cookies = await this.page.context().cookies();
    return { 'X-CSRF-Token': cookies.find((cookie) => cookie.name === 'studio_csrf')?.value ?? '' };
  }

  async send(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, data?: unknown) {
    return this.request.fetch(path, { method, data, headers: await this.csrf() });
  }

  async post(path: string, data: unknown) {
    const response = await this.send('POST', path, data);
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async get(path: string) {
    const response = await this.request.get(path);
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async upload(project: string, name: string, text: string) {
    const response = await this.request.post(`/api/v1/assets?project=${project}`, {
      headers: await this.csrf(),
      multipart: { kind: 'dataset', name, file: { name: `${name}.jsonl`, mimeType: 'application/jsonl', buffer: Buffer.from(text) } },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json();
  }

  async uploadTraces(project: string, format: string, filename: string, text: string) {
    const response = await this.request.post(`/api/v1/imports?project=${project}`, {
      headers: await this.csrf(),
      multipart: { format, file: { name: filename, mimeType: 'application/json', buffer: Buffer.from(text) } },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json();
  }
}

/** The import panel of the Datasets page: upload, map, review, accept. */
class ImportSteps {
  constructor(private readonly page: Page) {}

  async upload(format: string, filename: string, text: string, records: number): Promise<void> {
    await this.page.goto('/datasets?tab=imports');
    await expect(this.page.getByRole('heading', { level: 1, name: 'From production' })).toBeVisible();
    await this.page.getByLabel('Format').selectOption({ label: format });
    await this.page.getByLabel('Trace file').setInputFiles({ name: filename, mimeType: 'application/json', buffer: Buffer.from(text) });
    await this.page.getByRole('button', { name: 'Upload' }).click();
    await expect(this.page.getByText(`${records} records read`)).toBeVisible();
  }

  /** Fields of the chat suite: question and label. */
  async map(question: string, label: string, toast: string | RegExp): Promise<void> {
    await this.page.getByLabel('Fields of').selectOption('suite:chat');
    const paths = this.page.getByLabel('From the trace');
    await expect(paths).toHaveCount(2);
    await expect(this.page.getByLabel('Dataset field').nth(0)).toHaveValue('question');
    await paths.nth(0).selectOption(question);
    await paths.nth(1).selectOption(label);
    await this.page.getByRole('button', { name: /Make candidates|Map again/ }).click();
    await expect(this.page.getByText(toast)).toBeVisible();
  }
}

let personal = '';

test.describe.configure({ mode: 'serial' });

test.describe('stage 2 acceptance', () => {
  test.skip(!ADMIN_PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

  test.beforeAll(async ({ browser }) => {
    // The admin makes Elif's account; Elif works alone, in no team.
    const page = await browser.newPage();
    const login = await page.request.post('/api/v1/auth/login', { data: { username: ADMIN, password: ADMIN_PASSWORD } });
    expect(login.ok(), await login.text()).toBeTruthy();
    await new Api(page.request, page).post('/api/v1/users', { username: ELIF, display_name: 'Elif', password: ELIF_PASSWORD });
    await page.close();
  });

  test('N1-N2: two projects, each page shows one, same names do not collide', async ({ page, browser }) => {
    const session = new DemoSession(page);
    const api = new Api(page.request, page);
    await session.signIn(ELIF, ELIF_PASSWORD);

    await test.step('the first sign-in makes a personal project, and no team', async () => {
      const projects: { slug: string; kind: string }[] = await api.get('/api/v1/projects');
      expect(projects.map((project) => project.kind)).toEqual(['personal']);
      personal = projects[0].slug;
      await expect(page).toHaveURL(new RegExp(`project=${personal}`));
      await expect(page.getByRole('button', { name: `Project: ${ELIF} (personal)` })).toBeVisible();
    });

    await test.step('N1. a second project from the Projects page', async () => {
      await session.open('Projects', 'Projects');
      await page.getByRole('button', { name: 'New project' }).click();
      await page.getByLabel('Slug').fill(DOCS);
      await page.getByLabel('Name', { exact: true }).fill('Docs RAG');
      await page.getByLabel('Description').fill('The documentation assistant.');
      await page.getByRole('button', { name: 'Create' }).click();
      await expect(page.getByText('Project Docs RAG created.')).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`project=${DOCS}`));
      await expect(page.getByRole('button', { name: 'Project: Docs RAG' })).toBeVisible();
    });

    await test.step('N1. records in each project: the form saves to the selected one', async () => {
      await session.open('Agents', 'Agents');
      await expect(page.getByLabel('Project', { exact: true })).toHaveValue(DOCS);
      await page.getByLabel('Agent slug').fill(BOT_B);
      await page.getByRole('button', { name: 'Register' }).click();
      await expect(page).toHaveURL(new RegExp(`/agents/${DOCS}/${BOT_B}`));

      await api.post(`/api/v1/agents?project=${personal}`, { slug: BOT_A, type: 'chat' });
      // A version of each agent: the Fleet lists versions.
      for (const [project, agent] of [[personal, BOT_A], [DOCS, BOT_B]]) {
        await api.post(`/api/v1/agents/${agent}/versions?project=${project}`, {
          model: MODEL,
          prompt: { name: PROMPT, system: 'Answer yes or no.', template: '{question}' },
        });
      }
      // N2: the same dataset and prompt names in both projects.
      for (const project of [personal, DOCS]) {
        await api.upload(project, GOLDEN, QUESTIONS(project));
        await api.post(`/api/v1/prompts?project=${project}`, { name: PROMPT, system: 'Answer yes or no.', template: '{question}' });
      }
      await api.upload(personal, ONLY_A, QUESTIONS('only'));
      const sha = (await api.get(`/api/v1/assets?project=${personal}&kind=dataset`)).find((asset: { name: string }) => asset.name === ONLY_A).latest
        .sha256;
      const workflow = {
        name: FLOW_A,
        nodes: [{ id: 'questions', type: 'dataset_loader', config: { sha256: sha, fields: ['question'] } }],
        edges: [],
      };
      const saved = await api.post(`/api/v1/workflows?project=${personal}`, { workflow, note: 'first' });
      await api.post(`/api/v1/runs?project=${personal}`, { workflow, workflow_version_id: saved.latest.id });
    });

    const pages: [string, string, string, string][] = [
      // nav link, heading, text of the personal project, text of the docs project
      ['Fleet', 'Fleet', BOT_A, BOT_B],
      ['Agents', 'Agents', BOT_A, BOT_B],
      ['Datasets', 'Datasets', ONLY_A, GOLDEN],
      ['Runs', 'Runs', FLOW_A, ''],
    ];
    const shows = async (project: string) => {
      const mine = project === personal ? 2 : 3;
      const other = project === personal ? 3 : 2;
      for (const page_ of pages) {
        await session.open(page_[0], page_[1]);
        await expect(page).toHaveURL(new RegExp(`project=${project}`));
        // Visible text only: a filter of the page can hold the name as a hidden option.
        if (page_[mine]) await expect(page.getByText(page_[mine]).filter({ visible: true }).first()).toBeVisible();
        if (page_[other] && page_[other] !== GOLDEN) await expect(page.getByText(page_[other])).toHaveCount(0);
      }
      await session.open('Prompts', 'Prompts');
      // One saved prompt of this name; "In agent versions" below lists it again.
      const saved = page.getByRole('table', { name: 'Saved prompts' });
      await expect(saved.getByText(PROMPT, { exact: true })).toHaveCount(1);
      await (await new MainNav(page).link('Workflow Studio')).click();
      await page.getByRole('button', { name: 'More', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Open' }).click();
      const dialog = page.getByRole('dialog', { name: 'Saved workflows' });
      await expect(dialog.getByText(FLOW_A)).toHaveCount(project === personal ? 1 : 0);
      await page.keyboard.press('Escape');
    };

    await test.step('N1. each page shows only the selected project', async () => {
      // The records above came over the API: a reload drops the cached lists.
      await page.reload();
      await shows(DOCS);
      await session.chooseProject(personal);
      await shows(personal);
    });

    await test.step('N1. a reload and a shared link open the same project', async () => {
      await session.chooseProject(DOCS);
      await session.open('Agents', 'Agents');
      await page.reload();
      await expect(page.getByRole('button', { name: 'Project: Docs RAG' })).toBeVisible();
      await expect(page.getByText(BOT_B).first()).toBeVisible();

      // Another browser: no stored choice, only the link.
      const link = page.url();
      const other = await browser.newContext();
      const second = await other.newPage();
      await new DemoSession(second).signIn(ELIF, ELIF_PASSWORD);
      await second.goto(link);
      await expect(second.getByRole('button', { name: 'Project: Docs RAG' })).toBeVisible();
      await expect(second.getByText(BOT_B).first()).toBeVisible();
      await expect(second.getByText(BOT_A)).toHaveCount(0);
      await other.close();
    });

    await test.step('N1. a project of a team that Elif is not in stays hidden', async () => {
      const response = await page.request.get('/api/v1/projects/support');
      expect(response.status()).toBe(404);
      await page.getByRole('button', { name: /^Project: / }).click();
      await page.getByLabel('Search projects').fill('support');
      await expect(page.getByText('No project matches.')).toBeVisible();
      await page.keyboard.press('Escape');
    });

    await test.step("N2. a gate of one project cannot read the other's dataset", async () => {
      await page.goto(`/agents/${DOCS}/${BOT_B}?tab=settings`);
      // The gate settings show as text until Edit opens the form.
      await page.locator('div').filter({ has: page.getByRole('heading', { name: 'Gate settings' }) }).getByRole('button', { name: 'Edit', exact: true }).last().click();
      const choices = page.getByLabel('Dataset', { exact: true }).locator('option');
      await expect(choices.filter({ hasText: GOLDEN })).toHaveCount(1);
      await expect(choices.filter({ hasText: ONLY_A })).toHaveCount(0);

      const foreign = (await api.get(`/api/v1/assets?project=${personal}&kind=dataset`)).find((asset: { name: string }) => asset.name === GOLDEN);
      const response = await api.send('PUT', `/api/v1/agents/${BOT_B}/gate-settings?project=${DOCS}`, {
        suite: 'chat',
        dataset_version_id: foreign.latest.id,
        rates: {},
        p95_max_s: null,
      });
      expect([404, 422], await response.text()).toContain(response.status());
    });
  });

  test('N3: the datasets of an agent, the sha256 of each gate, a new golden set', async ({ page }) => {
    const session = new DemoSession(page);
    const api = new Api(page.request, page);
    await session.signIn(ELIF, ELIF_PASSWORD);

    await test.step('before a gate: the suite file is current', async () => {
      await page.goto(`/agents/${DOCS}/${BOT_B}?tab=datasets`);
      await expect(page.getByText('the suite file · current: the next gate reads it')).toBeVisible();
      await expect(page.getByText('no gate yet').first()).toBeVisible();
      await GateRows.apply([ELIF, ELIF_PASSWORD], DOCS, BOT_B, 'chat');
    });

    let gateId = 0;
    await test.step('a gate of v1', async () => {
      await session.openVersion(DOCS, BOT_B, 1, 'gates');
      await page.getByLabel('Suite', { exact: true }).selectOption('chat');
      await page.getByRole('button', { name: 'Run gate' }).click();
      await expect(page).toHaveURL(/\/gates\/\d+/);
      gateId = Number(new URL(page.url()).pathname.split('/').pop());
      await expect(page.getByText(/checks passed|checks did not pass|stopped with an error|NOT ENOUGH DATA/).first()).toBeVisible({ timeout: GATE_TIMEOUT_MS });
    });

    await test.step('the card names the sha256 that the gate read', async () => {
      const gate = await api.get(`/api/v1/gates/${gateId}`);
      const sha: string = gate.resolved.dataset_sha256;
      await page.goto(`/agents/${DOCS}/${BOT_B}?tab=datasets`);
      const row = page.getByRole('row').filter({ hasText: sha.slice(0, 12) });
      await expect(row).toBeVisible();
      await expect(row.getByRole('cell').nth(3)).toHaveText('1');
      await expect(row.locator(`a[href="/gates/${gateId}"]`)).toBeVisible();
    });

    await test.step('a new golden set for the agent: the next gate reads it', async () => {
      const name = `${BOT_B}-golden`;
      await expect(page.getByLabel('New golden set for this agent')).toHaveValue(name);
      await page.getByRole('button', { name: 'Create and use' }).click();
      await expect(page.getByText(`${name}@1 created. The next gate of ${BOT_B} reads it.`)).toBeVisible();
      await expect(page.getByRole('link', { name: `${name}@1` })).toBeVisible();
      await expect(page.getByText('uploaded · current: the next gate reads it')).toBeVisible();
      const settings = await api.get(`/api/v1/agents/${BOT_B}/gate-settings?project=${DOCS}`);
      expect(settings.dataset).toBe(`${name}@1`);
    });

    await test.step('N1. the gate shows in the gate runs of its project only', async () => {
      await session.chooseProject(DOCS);
      await session.open('Gates', 'Gates');
      await expect(page.getByRole('img', { name: `last 1 gates of ${BOT_B}` })).toBeVisible();
      await session.chooseProject(personal);
      await session.open('Gates', 'Gates');
      await expect(page.getByText(BOT_B)).toHaveCount(0);
    });
  });

  test('N4: a Langfuse export becomes a new version of a golden set', async ({ page }) => {
    const session = new DemoSession(page);
    const api = new Api(page.request, page);
    await session.signIn(ELIF, ELIF_PASSWORD);
    await session.chooseProject(DOCS);
    const steps = new ImportSteps(page);

    await steps.upload('Langfuse export (JSON or JSONL)', 'langfuse-export.json', TraceFiles.langfuse(), 5);
    await steps.map('last_user', 'metadata.expected', '5 candidates.');
    await expect(page.getByText('Candidates · 5 pending, 0 accepted, 0 rejected')).toBeVisible();

    await test.step('fix one row: the trace has no expected answer', async () => {
      const id = `lf-5-${STAMP}`;
      // The row of the candidate table (the mapping preview also names the trace).
      const row = page.getByRole('row').filter({ has: page.getByRole('button', { name: `Edit ${id}` }) });
      await expect(row).toContainText('fill label to accept');
      await page.getByRole('button', { name: `Edit ${id}` }).click();
      await page.getByLabel(`label of ${id}`).fill('yes');
      await page.getByRole('button', { name: `Save ${id}` }).click();
      await expect(page.getByText('fill label to accept')).toHaveCount(0);
    });

    await test.step('reject two rows', async () => {
      await page.getByRole('button', { name: `Reject lf-3-${STAMP}` }).click();
      await page.getByRole('button', { name: `Reject lf-4-${STAMP}` }).click();
      await expect(page.getByText('Candidates · 3 pending, 0 accepted, 2 rejected')).toBeVisible();
    });

    await test.step('add the rest to the golden set: one new version', async () => {
      const before = (await api.get(`/api/v1/assets?project=${DOCS}&kind=dataset`)).find((asset: { name: string }) => asset.name === GOLDEN);
      await page.getByLabel('Select every pending row').check();
      await page.getByLabel('Add to').selectOption({ label: GOLDEN });
      await page.getByLabel('Note').fill('three answers from the docs traces');
      await page.getByRole('button', { name: 'Add 3 to dataset' }).click();
      await expect(page.getByText(`3 rows added: version ${before.latest.number + 1} of the dataset.`)).toBeVisible();
      await expect(page.getByText('Candidates · 0 pending, 3 accepted, 2 rejected')).toBeVisible();

      const after = await api.get(`/api/v1/assets/${before.id}`);
      expect(after.latest.number).toBe(before.latest.number + 1);
      expect(after.latest.rows).toBe(before.latest.rows + 3);
      expect(after.latest.note).toBe('three answers from the docs traces');
    });
  });

  test('N5: OTel and JSONL files; a trace becomes a candidate once', async ({ page }) => {
    const session = new DemoSession(page);
    const api = new Api(page.request, page);
    await session.signIn(ELIF, ELIF_PASSWORD);
    await session.chooseProject(DOCS);
    const steps = new ImportSteps(page);
    const otelSet = `otel-golden-${STAMP}`;

    await test.step('OTel: upload, map, add to a new dataset', async () => {
      await steps.upload('OpenTelemetry OTLP JSON', 'otlp.json', TraceFiles.otel(), 2);
      await steps.map('last_user', 'output', '2 candidates.');
      await page.getByLabel('Select every pending row').check();
      await page.getByLabel('Dataset name').fill(otelSet);
      await page.getByLabel('Check fields of').selectOption('chat');
      await page.getByRole('button', { name: 'Add 2 to dataset' }).click();
      await expect(page.getByText('2 rows added: version 1 of the dataset.')).toBeVisible();
    });

    await test.step('the same OTel file again: no new candidates', async () => {
      await steps.upload('OpenTelemetry OTLP JSON', 'otlp.json', TraceFiles.otel(), 2);
      await steps.map('last_user', 'output', '0 candidates; 2 records were candidates already.');
    });

    await test.step('JSONL over the API: the same rule', async () => {
      const mapping = { fields: { question: 'source.question', label: 'source.label' } };
      for (const created of [2, 0]) {
        const upload = await api.uploadTraces(DOCS, 'jsonl', 'traces.jsonl', TraceFiles.jsonl());
        const response = await api.send('PUT', `/api/v1/imports/${upload.id}/mapping`, mapping);
        expect(response.ok(), await response.text()).toBeTruthy();
        const mapped = await response.json();
        expect([mapped.created, mapped.duplicates]).toEqual([created, 2 - created]);
        if (created) {
          const candidates: { id: number }[] = await api.get(`/api/v1/imports/${upload.id}/candidates?status=pending`);
          const accepted = await api.post(`/api/v1/imports/${upload.id}/accept`, {
            candidate_ids: candidates.map((row) => row.id),
            new_dataset_name: `jsonl-golden-${STAMP}`,
            suite: 'chat',
            note: 'from JSONL',
          });
          expect([accepted.accepted, accepted.number]).toEqual([2, 1]);
        }
      }
    });
  });

  test('N6: old team addresses and the CLI still work', async ({ page }) => {
    const session = new DemoSession(page);
    const api = new Api(page.request, page);
    await session.signIn(ADMIN, ADMIN_PASSWORD);

    await test.step('old API address of an agent: the team project', async () => {
      // A team with more than one project: the old address names the project.
      const agent = await api.get('/api/v1/teams/support/agents/refund-bot?project=support');
      expect(agent.project).toBe('support');
      const versions: unknown[] = await api.get('/api/v1/teams/support/agents/refund-bot/versions?project=support');
      expect(versions.length).toBeGreaterThanOrEqual(2);
    });

    await test.step('old UI link of a version', async () => {
      await session.openVersion('support', 'refund-bot', 2);
    });

    await test.step('the evenbeam CLI: team/agent@vN and agent@vN --project', async () => {
      test.skip(!PLATFORM_DIR, 'Set E2E_PLATFORM_DIR to run the CLI in the studio-core container.');
      const key = await api.post('/api/v1/me/api-keys', { name: `e2e-cli-${STAMP}`, expires_in_days: 1 });
      try {
        for (const target of [['support/refund-bot@v2'], ['refund-bot@v2', '--project', 'support']]) {
          const output = CliRun.gate(key.key, target);
          expect(output.status, output.stderr).toBeLessThanOrEqual(1);
          const report = JSON.parse(output.stdout);
          expect(report.gate.version).toBe('support/refund-bot@v2');
        }
      } finally {
        await api.send('DELETE', `/api/v1/me/api-keys/${key.prefix}`);
      }
    });
  });
});

/** ``evenbeam gate`` in the studio-core container of the stack under test. */
class CliRun {
  static gate(key: string, target: string[]): { status: number; stdout: string; stderr: string } {
    const args = ['compose', 'exec', '-T', '-e', `STUDIO_API_KEY=${key}`, 'studio-core', 'evenbeam', 'gate', ...target, '--format', 'json'];
    try {
      const stdout = execFileSync('docker', args, { cwd: PLATFORM_DIR, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'], timeout: GATE_TIMEOUT_MS });
      return { status: 0, stdout, stderr: '' };
    } catch (error) {
      const failed = error as { status: number | null; stdout: string; stderr: string };
      return { status: failed.status ?? 2, stdout: failed.stdout ?? '', stderr: failed.stderr ?? '' };
    }
  }
}
