import { expect, request as playwright, test, type APIRequestContext, type APIResponse } from '@playwright/test';
import { DemoSession } from './DemoSession';
import { GateRows } from './GateRows';

/**
 * Stage 3 acceptance: teams with projects and project roles (S3, S5, S8,
 * S11, S12, S17, S19, S20). Run it after demo.spec.ts: the demo seeder
 * makes the Knowledge team, the four projects and the personas, and S5
 * reads the demo gates of refund-bot.
 *
 * New projects, agents and users carry a stamp, so the spec can run again
 * on the same stack. S20 opens every provider again at the end.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'demo-password-1';
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';
const REAL = process.env.E2E_REAL !== '0' && MODEL !== 'mock';
const GATE_TIMEOUT_MS = Number(process.env.E2E_GATE_TIMEOUT_S ?? 600) * 1000;

const STAMP = Date.now().toString(36);
const TEAM = 'support';
const REFUND = `refund-${STAMP}`;
const TRIAGE = `triage-${STAMP}`;
const HELPDESK = 'it-helpdesk-qa';
const HR = 'hr-policy-qa';
const OKAN = `okan-${STAMP}`;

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

  async upload(project: string, kind: 'dataset' | 'corpus', name: string, text: string) {
    const response = await this.context.post(`/api/v1/assets?project=${project}`, {
      headers: { 'X-CSRF-Token': this.csrf },
      multipart: { kind, name, file: { name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from(text) } },
    });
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

const people = new People();
let admin: Client;
let lena: Client;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  admin = await people.sign(ADMIN, ADMIN_PASSWORD);
  lena = await people.sign('lena');
});

test.afterAll(async () => {
  await people.close();
});

test.describe('stage 3: teams, projects and project roles', () => {
  test('S3: a team lead opens projects and gives project roles', async ({ page }) => {
    await test.step('Lena opens two projects in the Support team', async () => {
      for (const [slug, name] of [
        [REFUND, `Refund assistant ${STAMP}`],
        [TRIAGE, `Ticket triage ${STAMP}`],
      ]) {
        await lena.ok('POST', '/api/v1/projects', { slug, name, team: TEAM });
      }
    });

    await test.step('Lena gives each person a role; Ali gets none', async () => {
      const roles: [string, string, string][] = [
        [REFUND, 'can', 'engineer'],
        [TRIAGE, 'ece', 'engineer'],
        [REFUND, 'murat', 'reviewer'],
        [REFUND, 'vic', 'viewer'],
        [TRIAGE, 'vic', 'viewer'],
      ];
      for (const [project, user, role] of roles) {
        await lena.ok('PUT', `/api/v1/projects/${project}/members/${user}`, { role });
      }
      const members = await lena.ok('GET', `/api/v1/projects/${REFUND}/members`);
      const byName = Object.fromEntries(members.map((member: { username: string; role: string }) => [member.username, member.role]));
      expect(byName).toMatchObject({ lena: 'lead', can: 'engineer', murat: 'reviewer', vic: 'viewer' });
      expect(byName.ali).toBeUndefined();
      expect(byName.ece).toBeUndefined();
    });

    await test.step('an engineer may not give roles', async () => {
      const can = await people.sign('can');
      expect(await can.status('PUT', `/api/v1/projects/${REFUND}/members/ece`, { role: 'viewer' })).toBe(403);
    });

    await test.step('each change is in the activity of the project', async () => {
      const activity = await lena.ok('GET', `/api/v1/projects/${REFUND}/activity?user=lena&kind=project`);
      const changed = activity
        .filter((entry: { action: string }) => entry.action === 'project.member_set')
        .map((entry: { detail: { user?: string } }) => entry.detail.user);
      for (const user of ['can', 'murat', 'vic']) expect(changed).toContain(user);
    });

    await test.step('the Projects page shows the members and the activity', async () => {
      const session = new DemoSession(page);
      await session.signIn('lena', DEMO_PASSWORD);
      await page.goto('/projects');
      await page.getByRole('button', { name: `Members of Refund assistant ${STAMP}` }).click();
      await expect(page.getByRole('heading', { name: `Members of Refund assistant ${STAMP}` })).toBeVisible();
      await expect(page.getByText('murat', { exact: true }).first()).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toBeHidden();
      await page.getByRole('button', { name: `Activity of Refund assistant ${STAMP}` }).click();
      await expect(page.getByRole('heading', { name: `Activity of Refund assistant ${STAMP}` })).toBeVisible();
      await expect(page.getByRole('cell', { name: /project\.member/ }).first()).toBeVisible();
    });
  });

  test('S19: a team member with no project role sees the names only', async ({ page }) => {
    const ali = await people.sign('ali');
    const projects = await ali.ok('GET', '/api/v1/projects');
    const refund = projects.find((project: { slug: string }) => project.slug === REFUND);
    expect(refund).toMatchObject({ member: false, role: null });
    for (const path of ['/api/v1/agents', '/api/v1/prompts', '/api/v1/assets?kind=dataset', '/api/v1/workflows']) {
      const separator = path.includes('?') ? '&' : '?';
      expect(await ali.status('GET', `${path}${separator}project=${REFUND}`), path).toBe(403);
    }
    // The team's agent list of the whole team is not a way around it.
    const all = await ali.ok('GET', '/api/v1/agents?project=*');
    expect(all.filter((agent: { project: string }) => agent.project === REFUND)).toEqual([]);

    const session = new DemoSession(page);
    await session.signIn('ali', DEMO_PASSWORD);
    await page.goto('/projects');
    await expect(page.getByText('You have no role in this project. Ask a project lead to add you.').first()).toBeVisible();
    // The picker offers only projects with a role.
    await page.getByRole('button', { name: /^Project: / }).click();
    await page.getByLabel('Search projects').fill(REFUND);
    await expect(page.getByRole('listbox', { name: 'Projects' }).getByRole('option')).toHaveCount(0);
  });

  test('S8: a viewer reads but does not act, and the labs are closed to them', async ({ page }) => {
    const vic = await people.sign('vic');
    expect(await vic.status('GET', `/api/v1/agents?project=${REFUND}`)).toBe(200);
    expect(await vic.status('POST', `/api/v1/agents?project=${REFUND}`, { slug: `x-${STAMP}`, type: 'chat' })).toBe(403);
    // A lab call goes through the studio: lab.use is for an engineer or more.
    const lab = await vic.fetch('POST', `/api/v1/labs/prompt/run?project=${REFUND}`, { version: 'v1', model: MODEL, repeats: 1, inputs: {} });
    expect(lab.status()).toBe(403);
    expect(await lab.text()).toContain('lab.use');
    // The lab docs and other reads stay open to a viewer.
    expect(await vic.status('GET', `/api/v1/labs/prompt/prompts?project=${REFUND}`)).toBe(200);

    const session = new DemoSession(page);
    await session.signIn('vic', DEMO_PASSWORD);
    await session.openVersion(TEAM, 'refund-bot', 2, 'gates');
    await expect(page.getByRole('button', { name: 'Run gate' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Promote|Retire|Make candidate/ })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Comments' }).click();
    await expect(page.getByRole('heading', { name: 'Comments on the agent' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Comment', exact: true })).toHaveCount(0);
  });

  test('S11: another project of the team stays closed, also in the labs', async () => {
    const ayse = await people.sign('ayse');
    const burak = await people.sign('burak');
    const corpus = await ayse.upload(HR, 'corpus', `hr-handbook-${STAMP}`, 'Leave: 20 days a year. Notice: 4 weeks.');
    const sha = corpus.latest.sha256 as string;

    await test.step('UI and API: no agents, corpora, prompts or runs of HR', async () => {
      const projects = await burak.ok('GET', '/api/v1/projects');
      expect(projects.find((project: { slug: string }) => project.slug === HR)).toMatchObject({ member: false });
      // Another team: not even the name.
      expect(projects.find((project: { slug: string }) => project.slug === TEAM)).toBeUndefined();
      for (const path of ['/api/v1/agents', '/api/v1/prompts', '/api/v1/assets?kind=corpus', '/api/v1/runs']) {
        const separator = path.includes('?') ? '&' : '?';
        expect(await burak.status('GET', `${path}${separator}project=${HR}`), path).toBe(403);
      }
      expect(await burak.status('GET', `/api/v1/agents?project=${TEAM}`)).toBe(404);
      const own = await burak.ok('GET', `/api/v1/assets?kind=corpus&project=${HELPDESK}`);
      expect(own.map((asset: { name: string }) => asset.name)).not.toContain(`hr-handbook-${STAMP}`);
    });

    await test.step('a lab call with the HR corpus is refused', async () => {
      const response = await burak.fetch('POST', `/api/v1/labs/rag/benchmark?project=${HELPDESK}`, {
        corpus_sha256: sha,
        questions: [{ question: 'How many leave days?', expected: '20' }],
        chunk_sizes: [200],
        model: MODEL,
      });
      expect(response.status()).toBe(403);
    });
  });

  test('S12: a failed version reaches production only by an admin override with a reason', async ({ page }) => {
    const ayse = await people.sign('ayse');
    const agent = `policy-bot-${STAMP}`;
    const base = `/api/v1/agents/${agent}`;
    await ayse.ok('POST', `/api/v1/agents?project=${HR}`, { slug: agent, type: 'chat' });
    const v1 = await ayse.ok('POST', `${base}/versions?project=${HR}`, {
      model: MODEL,
      prompt: { name: `policy-${STAMP}`, system: 'Answer from the HR policy with yes or no.', template: '{question}' },
    });
    const v2 = await ayse.ok('POST', `${base}/versions?project=${HR}`, {
      model: MODEL,
      prompt: { name: `policy-${STAMP}`, system: 'Answer yes.', template: '{question}' },
    });
    const stage = (number: number) => `${base}/versions/${number}/stage?project=${HR}`;

    await test.step('v1 goes to production by an override (no gate yet)', async () => {
      await ayse.ok('POST', stage(v1.number), { stage: 'candidate' });
      await admin.ok('POST', stage(v1.number), { stage: 'production', reason: `S12 ${STAMP}: first version` });
    });

    await test.step('v2 is gated; the lead may not override, the admin may', async () => {
      // Any model but mock: the gate runs end to end. A small set
      // (E2E_GATE_ROWS) ends with NOT_ENOUGH_DATA, which does not pass too.
      if (MODEL !== 'mock') {
        await GateRows.apply(['ayse', DEMO_PASSWORD], HR, agent, 'chat');
        const gate = await ayse.ok('POST', `${base}/versions/${v2.number}/gates?project=${HR}`, { baseline: 'production' });
        await page.goto(`/gates/${gate.id}?project=${HR}`);
        const session = new DemoSession(page);
        await session.signIn('ayse', DEMO_PASSWORD);
        await page.goto(`/gates/${gate.id}?project=${HR}`);
        await expect(page.getByText(/checks passed|checks did not pass|stopped with an error/)).toBeVisible({ timeout: GATE_TIMEOUT_MS });
      }
      await ayse.ok('POST', stage(v2.number), { stage: 'candidate' });
      const record = await ayse.ok('GET', `${base}/versions/${v2.number}?project=${HR}`);
      expect(record.last_gate).not.toBe('PASS');
      expect(await ayse.status('POST', stage(v2.number), { stage: 'production', reason: 'please' })).toBe(403);
      expect(await admin.status('POST', stage(v2.number), { stage: 'production', reason: '' })).toBe(409);
      const reason = `S12 ${STAMP}: Ayse asked; the policy team accepts the risk`;
      await admin.ok('POST', stage(v2.number), { stage: 'production', reason });

      const old = await ayse.ok('GET', `${base}/versions/${v1.number}?project=${HR}`);
      expect(old.stage).toBe('retired');
      const audit = await admin.ok('GET', '/api/v1/audit?action=version.gate_override');
      expect(audit.find((entry: { reason: string }) => entry.reason === reason)).toBeTruthy();
    });
  });

  test('S17: a person who leaves the team loses its projects at once', async () => {
    await admin.ok('POST', '/api/v1/users', { username: OKAN, display_name: 'Okan', password: DEMO_PASSWORD });
    await lena.ok('PUT', `/api/v1/teams/${TEAM}/members/${OKAN}`, { role: 'engineer' });
    await lena.ok('PUT', `/api/v1/projects/${TRIAGE}/members/${OKAN}`, { role: 'engineer' });
    const okan = await people.sign(OKAN);
    expect(await okan.status('GET', `/api/v1/agents?project=${TRIAGE}`)).toBe(200);

    await lena.ok('DELETE', `/api/v1/teams/${TEAM}/members/${OKAN}`);
    const ayse = await people.sign('ayse');
    await ayse.ok('PUT', `/api/v1/teams/knowledge/members/${OKAN}`, { role: 'engineer' });
    await ayse.ok('PUT', `/api/v1/projects/${HELPDESK}/members/${OKAN}`, { role: 'engineer' });

    // The same session: the access ends at once.
    expect(await okan.status('GET', `/api/v1/agents?project=${TRIAGE}`)).toBe(404);
    expect(await okan.status('GET', `/api/v1/agents?project=${HELPDESK}`)).toBe(200);
    // The old records stay in the activity of the project.
    const activity = await lena.ok('GET', `/api/v1/projects/${TRIAGE}/activity`);
    expect(activity.some((entry: { detail: { user?: string } }) => entry.detail.user === OKAN)).toBe(true);
  });

  test('S20: an admin opens a provider to some projects only; the audit log shows it', async () => {
    const report = await admin.ok('GET', '/api/v1/admin/providers');
    const providers: string[] = report.providers.map((provider: { name: string }) => provider.name);
    const can = await people.sign('can');
    const burak = await people.sign('burak');
    const reason = `S20 ${STAMP}: Knowledge only`;
    try {
      for (const provider of providers) {
        await admin.ok('PUT', `/api/v1/admin/provider-access/${provider}`, { projects: [HELPDESK, HR], reason });
      }

      // The model pickers list only what the project may use.
      expect((await can.ok('GET', `/api/v1/models?project=${REFUND}`)).models).not.toContain(MODEL);
      expect((await burak.ok('GET', `/api/v1/models?project=${HELPDESK}`)).models).toContain(MODEL);

      // A lab call of Can is refused before the lab; nothing reaches the model.
      const refused = await can.fetch('POST', `/api/v1/labs/prompt/run?project=${REFUND}`, { version: 'v1', model: MODEL, repeats: 1, inputs: {} });
      expect(refused.status()).toBe(403);
      expect(await refused.text()).toContain('may not use provider');
      // A run of Can is refused too.
      const run = await can.fetch('POST', `/api/v1/runs?project=${REFUND}`, {
        workflow: { name: 's20', nodes: [{ id: 'm', type: 'model_ref', config: { alias: MODEL } }], edges: [] },
      });
      expect(run.status()).toBe(403);

      // Selin's change and the refusals, with their reasons, in the audit log.
      const changes = await admin.ok('GET', '/api/v1/audit?action=provider.projects');
      expect(changes.filter((entry: { reason: string }) => entry.reason === reason).length).toBe(providers.length);
      const denied = await admin.ok('GET', '/api/v1/audit?action=provider.denied');
      expect(denied.some((entry: { target: string }) => entry.target === `project:${REFUND}`)).toBe(true);
    } finally {
      for (const provider of providers) {
        await admin.ok('PUT', `/api/v1/admin/provider-access/${provider}`, { projects: null, reason: `S20 ${STAMP}: open again` });
      }
    }
  });

  test('S5: a small regression does not pass the gate', async () => {
    test.skip(!REAL || GateRows.active, 'The verdicts need a real model and the full suite.');
    // refund-bot v1 is weaker than v2 in production (demo.spec). Against
    // production as the baseline, its gate is FAIL or NOT_ENOUGH_DATA.
    const gate = await admin.ok('POST', `/api/v1/agents/refund-bot/versions/1/gates?project=${TEAM}`, { baseline: 'production' });
    await expect
      .poll(async () => (await admin.ok('GET', `/api/v1/gates/${gate.id}`)).verdict, { timeout: GATE_TIMEOUT_MS, intervals: [5000] })
      .not.toBeNull();
    const record = await admin.ok('GET', `/api/v1/gates/${gate.id}`);
    expect(['FAIL', 'NOT_ENOUGH_DATA']).toContain(record.verdict);
  });
});
