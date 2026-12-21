import { expect, request as playwright, test, type APIRequestContext, type APIResponse } from '@playwright/test';
import { DemoSession } from './DemoSession';
import { GateRows } from './GateRows';

/**
 * Stage 4 acceptance: the nightly check (S10, S15-3, S16), the run queue
 * and the project quota. Run it after demo.spec.ts: the demo seeder makes
 * the Knowledge team, its two projects and the personas.
 *
 * The versions point at their corpus by name, so a new corpus version
 * changes the gate input of HR only. The admin starts the nightly check
 * by hand; the scheduler runs the same check at night.
 *
 * S16 step 1 (`ollama pull` gives a new model digest) needs a new model
 * download, so the unit tests of studio-core check it
 * (test_a_new_model_digest_is_listed_and_runs). This spec checks the
 * report and the page that show such a change.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'demo-password-1';
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';
const GATE_TIMEOUT_MS = Number(process.env.E2E_GATE_TIMEOUT_S ?? 600) * 1000;

const STAMP = Date.now().toString(36);
const HR = 'hr-policy-qa';
const HELPDESK = 'it-helpdesk-qa';
const HR_CORPUS = `hr-handbook-${STAMP}`;
const IT_CORPUS = `it-kb-${STAMP}`;
const HR_AGENT = `hr-bot-${STAMP}`;
const IT_AGENT = `it-bot-${STAMP}`;

interface Entry {
  version: string;
  outcome: 'ran' | 'skipped' | 'error';
  reason: string;
  gate_id: number | null;
}

/** One signed-in user of the API: the session cookie and the CSRF token. */
class Client {
  private constructor(
    readonly username: string,
    private readonly context: APIRequestContext,
    private readonly csrf: string,
  ) {}

  static async signIn(username: string, password: string): Promise<Client> {
    const context = await playwright.newContext({ baseURL: BASE_URL });
    const response = await context.post('/api/v1/auth/login', { data: { username, password } });
    expect(response.ok(), `${username} signs in: ${await response.text()}`).toBeTruthy();
    const cookies = (await context.storageState()).cookies;
    return new Client(username, context, cookies.find((cookie) => cookie.name === 'studio_csrf')?.value ?? '');
  }

  fetch(method: string, path: string, data?: unknown): Promise<APIResponse> {
    return this.context.fetch(path, { method, data, headers: method === 'GET' ? {} : { 'X-CSRF-Token': this.csrf } });
  }

  /** The JSON body; the call must succeed. */
  async ok(method: string, path: string, data?: unknown) {
    const response = await this.fetch(method, path, data);
    expect(response.ok(), `${this.username} ${method} ${path}: ${response.status()} ${await response.text()}`).toBeTruthy();
    return response.status() === 204 ? null : response.json();
  }

  async status(method: string, path: string, data?: unknown): Promise<number> {
    return (await this.fetch(method, path, data)).status();
  }

  /** A new corpus, or a new version of it (``assetId``). */
  async upload(project: string, name: string, text: string, assetId?: number) {
    const path = assetId ? `/api/v1/assets/${assetId}/versions` : `/api/v1/assets?project=${project}`;
    const multipart: Record<string, unknown> = { file: { name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from(text) } };
    if (!assetId) Object.assign(multipart, { kind: 'corpus', name });
    const response = await this.context.post(path, { headers: { 'X-CSRF-Token': this.csrf }, multipart: multipart as never });
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json();
  }

  async close(): Promise<void> {
    await this.context.dispose();
  }
}

/** The personas, signed in once for the whole spec. */
class People {
  readonly all: Client[] = [];

  async sign(username: string, password = DEMO_PASSWORD): Promise<Client> {
    const client = await Client.signIn(username, password);
    this.all.push(client);
    return client;
  }

  async close(): Promise<void> {
    await Promise.all(this.all.map((client) => client.close()));
  }
}

/** An agent in production whose version names its corpus. */
class ProductionAgent {
  constructor(
    readonly project: string,
    readonly slug: string,
    readonly number: number,
  ) {}

  get ref(): string {
    return `${this.project}/${this.slug}@v${this.number}`;
  }

  static async create(engineer: Client, admin: Client, project: string, slug: string, corpus: string): Promise<ProductionAgent> {
    await engineer.ok('POST', `/api/v1/agents?project=${project}`, { slug, type: 'chat' });
    // Groq runs: the nightly gates read a small set (E2E_GATE_ROWS).
    await GateRows.apply([ADMIN, ADMIN_PASSWORD], project, slug, 'chat');
    const version = await engineer.ok('POST', `/api/v1/agents/${slug}/versions?project=${project}`, {
      model: MODEL,
      prompt: { name: slug, system: 'Answer from the policy with yes or no.', template: '{question}' },
      corpus_ref: corpus,
    });
    const stage = `/api/v1/agents/${slug}/versions/${version.number}/stage?project=${project}`;
    await engineer.ok('POST', stage, { stage: 'candidate' });
    // No gate yet: only an admin override with a reason puts it in production.
    await admin.ok('POST', stage, { stage: 'production', reason: `stage4 ${STAMP}: first version` });
    return new ProductionAgent(project, slug, version.number);
  }
}

/** The nightly check, started by the admin; waits for the gates it starts. */
class NightlyCheck {
  constructor(private readonly admin: Client) {}

  async run(): Promise<{ id: number; entries: Entry[] }> {
    const report = await this.admin.ok('POST', '/api/v1/revalidation/nights');
    for (const entry of report.entries as Entry[]) {
      if (entry.gate_id === null) continue;
      await expect
        .poll(async () => (await this.admin.ok('GET', `/api/v1/gates/${entry.gate_id}`)).verdict, { timeout: GATE_TIMEOUT_MS, intervals: [3000] })
        .not.toBeNull();
    }
    return report;
  }

  static entry(report: { entries: Entry[] }, agent: ProductionAgent): Entry {
    const entry = report.entries.find((item) => item.version === agent.ref);
    expect(entry, `${agent.ref} is in the report`).toBeTruthy();
    return entry!;
  }
}

const people = new People();
let admin: Client;
let hr: ProductionAgent;
let it: ProductionAgent;
let hrCorpusId: number;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  admin = await people.sign(ADMIN, ADMIN_PASSWORD);
});

test.afterAll(async () => {
  await people.close();
});

test.describe('stage 4: nightly check, queue and quota', () => {
  test('S10: a new HR corpus version tests HR again that night; IT is not touched', async () => {
    const ayse = await people.sign('ayse');
    const burak = await people.sign('burak');
    const check = new NightlyCheck(admin);

    await test.step('each project has its own corpus and a production version that names it', async () => {
      hrCorpusId = (await ayse.upload(HR, HR_CORPUS, 'Leave: 20 days a year. Notice: 4 weeks.')).id;
      await burak.upload(HELPDESK, IT_CORPUS, 'VPN: reset the token in the portal.');
      hr = await ProductionAgent.create(ayse, admin, HR, HR_AGENT, HR_CORPUS);
      it = await ProductionAgent.create(burak, admin, HELPDESK, IT_AGENT, IT_CORPUS);
    });

    await test.step('the first check gates both: they have no gate yet', async () => {
      const report = await check.run();
      for (const agent of [hr, it]) {
        expect(NightlyCheck.entry(report, agent)).toMatchObject({ outcome: 'ran', reason: 'no gate yet' });
      }
    });

    await test.step('HR publishes corpus v2; only HR is affected', async () => {
      const version = await ayse.upload(HR, HR_CORPUS, 'Leave: 25 days a year. Notice: 4 weeks.', hrCorpusId);
      expect(version.created).toBe(true);
      const hrPreview = await ayse.ok('GET', `/api/v1/revalidation/preview?project=${HR}`);
      const affected = hrPreview.find((item: { version: string }) => item.version === hr.ref);
      expect(affected.changes.map((change: { field: string }) => change.field)).toEqual(['corpus_sha256']);
      const itPreview = await burak.ok('GET', `/api/v1/revalidation/preview?project=${HELPDESK}`);
      expect(itPreview.map((item: { version: string }) => item.version)).not.toContain(it.ref);
    });

    await test.step('that night HR runs again and IT keeps its result', async () => {
      const report = await check.run();
      const hrEntry = NightlyCheck.entry(report, hr);
      expect(hrEntry.outcome).toBe('ran');
      expect(hrEntry.reason).toMatch(/^corpus_sha256 /);
      expect(NightlyCheck.entry(report, it)).toMatchObject({ outcome: 'skipped' });
      const gate = await ayse.ok('GET', `/api/v1/gates/${hrEntry.gate_id}`);
      expect(gate.trigger).toBe('nightly');
      expect(gate.changes.map((change: { field: string }) => change.field)).toEqual(['corpus_sha256']);
    });
  });

  test('S15-3: the nightly check skips versions whose inputs did not change', async () => {
    const report = await new NightlyCheck(admin).run();
    for (const agent of [hr, it]) {
      const entry = NightlyCheck.entry(report, agent);
      expect(entry.outcome).toBe('skipped');
      expect(entry.reason).toMatch(/^inputs unchanged since gate #\d+$/);
    }
  });

  test('S16: the Nightly tab shows the affected versions and why each gate ran', async ({ page }) => {
    const ayse = await people.sign('ayse');
    const nights = await ayse.ok('GET', '/api/v1/revalidation/nights');
    const session = new DemoSession(page);
    await session.signIn('ayse', DEMO_PASSWORD);
    await session.chooseProject(HR);

    await page.goto('/gates?tab=nightly');
    await expect(page.getByRole('tab', { name: 'Nightly' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Affected versions')).toBeVisible();
    await expect(page.getByText(`Check #${nights[0].id}`)).toBeVisible();

    // The check before the last: the one that ran HR for the new corpus.
    await page.getByRole('cell', { name: `#${nights[1].id}`, exact: true }).click();
    const row = page.getByRole('row', { name: new RegExp(hr.ref) });
    await expect(row).toContainText('ran');
    await expect(row).toContainText('corpus_sha256');
    await row.getByRole('link').click();
    await expect(page.getByText('Changed inputs')).toBeVisible();
    await expect(page.getByText('trigger nightly')).toBeVisible();
  });

  test('queue: the queue lists only waiting runs, each with its place', async () => {
    const queue = await admin.ok('GET', '/api/v1/runs/queue');
    const places = queue.map((run: { position: number }) => run.position);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    for (const run of queue) {
      const record = await admin.ok('GET', `/api/v1/runs/${run.run_id}`);
      expect(record.status).toBe('queued');
    }
  });

  test('quota: a project over its daily limit gets 429 and an audit entry', async ({ page }) => {
    const burak = await people.sign('burak');
    const quota = `/api/v1/admin/projects/${HELPDESK}/quota`;
    const gate = `/api/v1/agents/${IT_AGENT}/versions/${it.number}/gates?project=${HELPDESK}`;

    expect(await burak.status('PUT', quota, { requests_per_day: 0 })).toBe(403);
    await admin.ok('PUT', quota, { requests_per_day: 0, tokens_per_day: null });
    try {
      const refused = await burak.fetch('POST', gate, { force: true, baseline: null });
      expect(refused.status()).toBe(429);
      expect((await refused.json()).error.code).toBe('quota_exceeded');
      const audit = await admin.ok('GET', '/api/v1/audit?action=quota.exceeded');
      expect(audit.length).toBeGreaterThan(0);

      const session = new DemoSession(page);
      await session.signIn('burak', DEMO_PASSWORD);
      await page.goto('/projects');
      await page.getByRole('button', { name: /Model use of IT helpdesk QA/ }).click();
      await expect(page.getByText(/Model requests: [\d,]+ of 0/)).toBeVisible();
    } finally {
      await admin.ok('PUT', quota, { requests_per_day: null, tokens_per_day: null });
    }
    const reset = await burak.ok('GET', `/api/v1/projects/${HELPDESK}/quota`);
    expect(reset).toMatchObject({ requests_per_day: null, tokens_per_day: null });
  });
});
