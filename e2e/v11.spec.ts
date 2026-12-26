import { expect, test } from '@playwright/test';
import { ApiUser } from './ApiUser';
import { DemoSession } from './DemoSession';
import { GateRows } from './GateRows';

/**
 * Release 1.1: what a user changes in the running app, with no restart of a
 * container. Run it after demo.spec.ts: the demo seeder makes the project
 * and the persona. Each test puts the settings back.
 */
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'demo-password-1';
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';
const GATE_TIMEOUT_MS = Number(process.env.E2E_GATE_TIMEOUT_S ?? 600) * 1000;

const STAMP = Date.now().toString(36);
const PROJECT = 'hr-policy-qa';
const AGENT = `v11-bot-${STAMP}`;
const PERSON = `deniz-${STAMP}`;
const FIRST_PASSWORD = 'first-password-1';
const SECOND_PASSWORD = 'second-password-2';

let admin: ApiUser;
let ayse: ApiUser;

test.describe.configure({ mode: 'serial' });
test.skip(!ADMIN_PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

test.beforeAll(async () => {
  admin = await ApiUser.signIn(ADMIN, ADMIN_PASSWORD);
  ayse = await ApiUser.signIn('ayse', DEMO_PASSWORD);
});

test.afterAll(async () => {
  await Promise.all([admin?.close(), ayse?.close()]);
});

test.describe('release 1.1', () => {
  test('a user sets the password with a link; the admin never types one', async ({ page, browser }) => {
    let link = '';
    await test.step('a new user starts with a link', async () => {
      await new DemoSession(page).signIn(ADMIN, ADMIN_PASSWORD);
      await page.goto('/access');
      await page.getByLabel('Username').fill(PERSON);
      await page.getByRole('button', { name: 'Create user' }).click();
      link = (await page.getByText(/\/password\//).textContent()) ?? '';
      const context = await browser.newContext();
      const guest = await context.newPage();
      await guest.goto(link);
      await expect(guest.getByRole('heading', { name: `Welcome, ${PERSON}` })).toBeVisible();
      await guest.getByLabel('New password').fill(FIRST_PASSWORD);
      await guest.getByLabel('Password again').fill(FIRST_PASSWORD);
      await guest.getByRole('button', { name: 'Save and sign in' }).click();
      await expect(guest).not.toHaveURL(/\/password\//);
      await guest.goto(link);
      await expect(guest.getByRole('heading', { name: 'This link does not work' })).toBeVisible();
      await context.close();
    });

    const path = `/api/v1/users/${PERSON}/password-link`;
    await test.step('the user can cancel a link and keep the password', async () => {
      const { token } = await admin.ok('POST', path);
      const deniz = await ApiUser.signIn(PERSON, FIRST_PASSWORD);
      await deniz.ok('POST', '/api/v1/me/password-links/cancel');
      expect(await deniz.status('GET', `/api/v1/password-links/${token}`)).toBe(404);
      await deniz.close();
    });

    await test.step('a used link changes the password, and the user sees who made it', async () => {
      const { token } = await admin.ok('POST', path);
      const before = await ApiUser.signIn(PERSON, FIRST_PASSWORD);
      await before.ok('POST', `/api/v1/password-links/${token}`, { password: SECOND_PASSWORD });
      await before.close();
      const context = await browser.newContext();
      const own = await context.newPage();
      await new DemoSession(own).signIn(PERSON, SECOND_PASSWORD);
      await expect(own.getByText(new RegExp(`with a link of ${ADMIN}`))).toBeVisible();
      await own.getByRole('button', { name: 'It was me' }).click();
      await expect(own.getByText(new RegExp(`with a link of ${ADMIN}`))).toBeHidden();
      await context.close();
    });
  });

  test('a server is added and removed in the running gateway', async () => {
    const name = `lm-${STAMP}`;
    const path = `/api/v1/admin/providers/${name}`;
    const find = (report: { providers: { name: string; local: boolean; allowed: boolean; key_set: boolean }[] }) => report.providers.find((item) => item.name === name);
    const added = find(await admin.ok('PUT', path, { base_url: 'http://host.docker.internal:1234/v1' }));
    expect(added).toMatchObject({ local: true, allowed: true, key_set: false });
    const keyed = await admin.fetch('PUT', `${path}/key`, { key: `secret-${STAMP}` });
    expect(keyed.ok()).toBeTruthy();
    const body = await keyed.text();
    expect(find(JSON.parse(body))).toMatchObject({ key_set: true });
    expect(body, 'the key never comes back').not.toContain(`secret-${STAMP}`);
    expect(find(await admin.ok('DELETE', path))).toBeUndefined();
    expect(await ayse.status('PUT', path, { base_url: 'http://localhost:1/v1' })).toBe(403);
  });

  test('a gate is paused and resumed in the page, and keeps its answers', async ({ page }) => {
    await ayse.ok('POST', `/api/v1/agents?project=${PROJECT}`, { slug: AGENT, type: 'chat' });
    await GateRows.apply([ADMIN, ADMIN_PASSWORD], PROJECT, AGENT, 'chat');
    const version = await ayse.ok('POST', `/api/v1/agents/${AGENT}/versions?project=${PROJECT}`, {
      model: MODEL,
      prompt: { name: AGENT, system: 'Answer from the policy with yes or no.', template: '{question}' },
    });
    const gate = await ayse.ok('POST', `/api/v1/agents/${AGENT}/versions/${version.number}/gates?project=${PROJECT}`, { force: true, baseline: null });

    await new DemoSession(page).signIn('ayse', DEMO_PASSWORD);
    await page.goto(`/gates/${gate.id}`);
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    const state = page.getByRole('region', { name: 'State' });
    await expect(state.getByText('PAUSED')).toBeVisible({ timeout: 60_000 });
    expect((await ayse.ok('GET', `/api/v1/gates/${gate.id}`)).verdict).toBeNull();

    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await expect.poll(async () => (await ayse.ok('GET', `/api/v1/gates/${gate.id}`)).verdict, { timeout: GATE_TIMEOUT_MS, intervals: [3000] }).not.toBeNull();
    const ended = await ayse.ok('GET', `/api/v1/gates/${gate.id}`);
    expect(['PASS', 'FAIL', 'NOT_ENOUGH_DATA']).toContain(ended.verdict);

    await ayse.ok('POST', `/api/v1/notes?project=${PROJECT}`, { target_kind: 'gate', target: String(gate.id), body: `Look at item 3 (${STAMP})` });
    await page.reload();
    await expect(page.getByText(`Look at item 3 (${STAMP})`)).toBeVisible();
  });

  test('a project makes its own gate; the lead publishes it', async () => {
    const name = `own-${STAMP}`;
    const url = `/api/v1/projects/${PROJECT}/suites/${name}`;
    const { suite } = await ayse.ok('GET', '/api/v1/suites/chat');
    expect((await ayse.ok('PUT', url, { base: `chat@${suite.version ?? 1}`, suite })).state).toBe('draft');
    expect((await ayse.ok('POST', `${url}/propose`)).state).toBe('proposed');
    expect((await admin.ok('POST', `${url}/publish`)).state).toBe('published');
    expect(await ayse.ok('GET', `/api/v1/suites?project=${PROJECT}`)).toContain(name);
  });

  test('the nightly check stops and starts with a setting', async () => {
    const path = '/api/v1/admin/operation';
    const before = await admin.ok('GET', path);
    try {
      await admin.ok('PUT', path, { ...before, nightly_on: false, reason: `v1.1 ${STAMP}` });
      expect((await admin.ok('GET', path)).nightly_on).toBe(false);
    } finally {
      await admin.ok('PUT', path, { ...before, reason: `v1.1 ${STAMP}: back` });
    }
  });

  test('an archived agent leaves the list and comes back', async () => {
    const slugs = async () => (await ayse.ok('GET', `/api/v1/agents?project=${PROJECT}`)).map((agent: { slug: string }) => agent.slug);
    const change = (archived: boolean) => admin.ok('PUT', '/api/v1/archive', { kind: 'agent', key: AGENT, project: PROJECT, archived });
    await change(true);
    expect(await slugs()).not.toContain(AGENT);
    await change(false);
    expect(await slugs()).toContain(AGENT);
  });

  test('the audit log filters by person and action, and never holds a password', async () => {
    const response = await admin.fetch('GET', `/api/v1/audit?actor=${PERSON}&action=user.password_change`);
    const text = await response.text();
    expect(JSON.parse(text)).toHaveLength(2);
    expect(text).not.toContain(SECOND_PASSWORD);
  });
});
