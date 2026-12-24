import { expect, test, type Locator, type Page } from '@playwright/test';
import { MainNav } from './MainNav';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DemoSession } from './DemoSession';

/**
 * Short video clips of the product for a promo video (B-roll), on a stack
 * with the demo data and the gates of demo.spec.ts (run it first). One
 * clip for each scene, WebM, 1440x900. Playwright does not show the mouse,
 * so the page gets a drawn cursor and a mark at each click. It runs only
 * with E2E_CLIPS=1.
 *
 *   E2E_CLIPS=1 E2E_PASSWORD=... npx playwright test e2e/clips.spec.ts
 */
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'demo-password-1';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.E2E_CLIP_DIR ?? path.resolve(HERE, '../../media/clips');
const TRACES = process.env.E2E_CLIP_TRACES ?? path.resolve(HERE, '../../evenbeam-platform/docs/samples/langfuse-traces.json');
const LAB_TIMEOUT_MS = Number(process.env.E2E_LAB_TIMEOUT_S ?? 300) * 1000;
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';
const TEAM = 'support';
const STAMP = Date.now().toString(36);

type Gate = { id: number; run_id: string | null; verdict: string | null; suite: string; version: string };

/** A drawn cursor and a ring at each click; Playwright videos have no mouse. */
class Cursor {
  static async install(page: Page): Promise<void> {
    await page.addInitScript(() => {
      const draw = () => {
        if (document.getElementById('clip-cursor')) return;
        const cursor = document.createElement('div');
        cursor.id = 'clip-cursor';
        Object.assign(cursor.style, {
          position: 'fixed',
          left: '0',
          top: '0',
          width: '22px',
          height: '22px',
          margin: '-11px 0 0 -11px',
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.85)',
          border: '2px solid rgba(20,20,20,0.6)',
          boxShadow: '0 1px 6px rgba(0,0,0,0.4)',
          pointerEvents: 'none',
          zIndex: '2147483647',
          transform: 'translate(-100px,-100px)',
        });
        document.body.appendChild(cursor);
        document.addEventListener('mousemove', (event) => (cursor.style.transform = `translate(${event.clientX}px,${event.clientY}px)`), true);
        document.addEventListener(
          'mousedown',
          (event) => {
            const ring = document.createElement('div');
            Object.assign(ring.style, {
              position: 'fixed',
              left: `${event.clientX - 20}px`,
              top: `${event.clientY - 20}px`,
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              border: '3px solid rgba(99,102,241,0.9)',
              pointerEvents: 'none',
              zIndex: '2147483646',
            });
            document.body.appendChild(ring);
            ring.animate([{ transform: 'scale(0.4)', opacity: 1 }, { transform: 'scale(1.4)', opacity: 0 }], { duration: 500 }).onfinish = () => ring.remove();
          },
          true,
        );
      };
      if (document.body) draw();
      else document.addEventListener('DOMContentLoaded', draw);
    });
  }
}

/** Slow, visible steps: the mouse moves to an element, then clicks. */
class Director {
  constructor(private readonly page: Page) {}

  async pause(ms = 1200): Promise<void> {
    await this.page.waitForTimeout(ms);
  }

  async point(target: Locator): Promise<void> {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (box) await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 30 });
    await this.pause(300);
  }

  async click(target: Locator): Promise<void> {
    await this.point(target);
    await target.click();
    await this.pause(800);
  }

  async type(target: Locator, text: string): Promise<void> {
    await this.click(target);
    await target.pressSequentially(text, { delay: 60 });
    await this.pause(500);
  }

  async select(target: Locator, value: string | { label: string }): Promise<void> {
    await this.point(target);
    await target.selectOption(value);
    await this.pause(800);
  }

  /** Scrolls the page down in small steps, then back to the top. */
  async scroll(distance = 900): Promise<void> {
    for (let done = 0; done < distance; done += 100) {
      await this.page.mouse.wheel(0, 100);
      await this.page.waitForTimeout(120);
    }
    await this.pause(800);
    await this.page.mouse.wheel(0, -distance);
    await this.pause(600);
  }

  async nav(link: string): Promise<void> {
    await this.click(await new MainNav(this.page).link(link));
  }
}

test.use({ video: { mode: 'on', size: { width: 1440, height: 900 } }, viewport: { width: 1440, height: 900 } });
test.describe.configure({ mode: 'serial' });

test.describe('promo clips', () => {
  test.skip(process.env.E2E_CLIPS !== '1', 'Set E2E_CLIPS=1 to record the clips.');
  test.skip(!ADMIN_PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

  let gates: Gate[] = [];

  test.beforeAll(async ({ browser }) => {
    mkdirSync(OUT, { recursive: true });
    const page = await browser.newPage();
    const login = await page.request.post('/api/v1/auth/login', { data: { username: ADMIN, password: ADMIN_PASSWORD } });
    expect(login.ok()).toBeTruthy();
    gates = (await (await page.request.get('/api/v1/gates?limit=200')).json()).filter((gate: Gate) => gate.suite.startsWith('chat@'));
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    await Cursor.install(page);
  });

  // The clip goes to OUT/<name>.webm when the page closes.
  test.afterEach(async ({ page }, info) => {
    const video = page.video();
    await page.close();
    if (video && info.status === 'passed') copyFileSync(await video.path(), path.join(OUT, `${info.title.split(':')[0]}.webm`));
  });

  const signIn = async (page: Page, user = ADMIN, password = ADMIN_PASSWORD) => {
    const session = new DemoSession(page);
    await session.signIn(user, password);
    return session;
  };
  const refundGate = (verdict: string) => gates.find((gate) => gate.verdict === verdict && gate.version.endsWith('refund-bot@v' + (verdict === 'PASS' ? 2 : 1)));

  test('01-fleet: the fleet of a team project', async ({ page }) => {
    await signIn(page);
    const act = new Director(page);
    await page.goto(`/fleet?project=${TEAM}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Fleet' })).toBeVisible();
    await act.pause(1500);
    await act.point(page.getByRole('row').filter({ hasText: 'refund-bot' }).first());
    await act.pause(1500);
    await act.scroll(600);
  });

  test('02-gate-pass: a gate run that passes', async ({ page }) => {
    const gate = refundGate('PASS');
    test.skip(!gate, 'No PASS gate of refund-bot v2: run demo.spec.ts with a real model first.');
    await signIn(page);
    const act = new Director(page);
    await page.goto(`/gates/${gate!.id}?project=${TEAM}`);
    await expect(page.getByText(/checks passed/)).toBeVisible();
    await act.pause(2000);
    await act.scroll(1800);
  });

  test('03-gate-compare: v1 FAIL against v2 PASS', async ({ page }) => {
    const pass = refundGate('PASS');
    const fail = refundGate('FAIL');
    test.skip(!pass || !fail, 'Needs the FAIL gate of v1 and the PASS gate of v2.');
    await signIn(page);
    const act = new Director(page);
    await page.goto(`/agents/${TEAM}/refund-bot?v=2&tab=versions&project=${TEAM}`);
    await expect(page.getByText(`${TEAM}/refund-bot@v2`).first()).toBeVisible();
    await act.select(page.getByLabel('Version A'), '1');
    await act.select(page.getByLabel('Version B'), '2');
    await act.click(page.getByRole('button', { name: 'Compare versions' }));
    await expect(page.getByRole('heading', { name: 'Compare gates' })).toBeVisible();
    await act.pause(1500);
    await act.scroll(1400);
  });

  test('04-version: a production version, its decision and the export', async ({ page }) => {
    await signIn(page, 'lena', DEMO_PASSWORD);
    const act = new Director(page);
    await page.goto(`/agents/${TEAM}/refund-bot?v=2&project=${TEAM}`);
    await expect(page.getByText(`${TEAM}/refund-bot@v2`).first()).toBeVisible();
    await act.pause(1500);
    await act.scroll(1600);
  });

  test('05-studio: the gate is a workflow in the studio', async ({ page }) => {
    const gate = refundGate('PASS') ?? gates[0];
    test.skip(!gate?.run_id, 'No gate run.');
    await signIn(page);
    const act = new Director(page);
    await page.goto(`/gates/${gate.id}?project=${TEAM}`);
    await act.click(page.getByRole('link', { name: 'Open in Studio' }));
    await expect(page.getByText(/Graph valid · \d+ nodes/)).toBeVisible();
    await act.pause(1500);
    const canvas = page.locator('.react-flow__pane').first();
    if (await canvas.isVisible()) {
      const box = (await canvas.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 20 });
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 - 250, box.y + box.height / 2 - 60, { steps: 40 });
      await page.mouse.up();
    }
    await act.pause(2000);
  });

  test('06-projects: switch between projects; each page shows one', async ({ page }) => {
    await signIn(page);
    const act = new Director(page);
    const project = `docs-rag-${STAMP}`;
    await page.goto(`/projects?project=${TEAM}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
    await act.click(page.getByRole('button', { name: 'New project' }));
    await act.type(page.getByLabel('Slug'), project);
    await act.type(page.getByLabel('Name', { exact: true }), 'Docs RAG');
    await act.click(page.getByRole('button', { name: 'Create' }));
    await expect(page).toHaveURL(new RegExp(`project=${project}`));
    await act.nav('Agents');
    await act.pause(1200);
    await act.click(page.getByRole('button', { name: /^Project: / }));
    await act.click(page.getByRole('listbox', { name: 'Projects' }).getByRole('option').filter({ hasText: 'team support' }));
    await act.pause(1500);
    await act.nav('Fleet');
    await act.pause(1500);
  });

  test('07-agent-datasets: the datasets that the gates of an agent read', async ({ page }) => {
    await signIn(page);
    const act = new Director(page);
    await page.goto(`/agents/${TEAM}/refund-bot?tab=datasets&project=${TEAM}`);
    const card = page.getByText('Dataset version');
    await expect(card).toBeVisible();
    await act.point(card);
    await act.pause(2500);
  });

  test('08-trace-import: golden set rows from a Langfuse export', async ({ page }) => {
    await signIn(page);
    const act = new Director(page);
    // A new personal project: a trace is a candidate only one time in a project.
    const project = `traces-${STAMP}`;
    const csrf = (await page.context().cookies()).find((cookie) => cookie.name === 'studio_csrf')?.value ?? '';
    const created = await page.request.post('/api/v1/projects', { data: { slug: project, name: 'Support traces' }, headers: { 'X-CSRF-Token': csrf } });
    expect(created.ok(), await created.text()).toBeTruthy();

    await page.goto(`/datasets?tab=imports&project=${project}`);
    await expect(page.getByRole('heading', { level: 1, name: 'From production' })).toBeVisible();
    await act.select(page.getByLabel('Format'), 'langfuse');
    await act.point(page.getByLabel('Trace file'));
    await page.getByLabel('Trace file').setInputFiles({ name: 'langfuse-traces.json', mimeType: 'application/json', buffer: readFileSync(TRACES) });
    await act.click(page.getByRole('button', { name: 'Upload' }));
    await act.select(page.getByLabel('Fields of'), 'suite:chat');
    const paths = page.getByLabel('From the trace');
    await act.select(paths.nth(0), 'last_user');
    await act.select(paths.nth(1), 'metadata.expected');
    await act.pause(1500);
    await act.click(page.getByRole('button', { name: 'Make candidates' }));
    await act.click(page.getByRole('button', { name: 'Edit trace-5' }));
    await act.type(page.getByLabel('label of trace-5'), 'yes');
    await act.click(page.getByRole('button', { name: 'Save trace-5' }));
    await act.click(page.getByRole('button', { name: 'Reject trace-4' }));
    await act.click(page.getByLabel('Select every pending row'));
    const name = page.getByLabel('Dataset name');
    await act.point(name);
    await name.fill('');
    await name.pressSequentially('support-golden', { delay: 60 });
    await act.select(page.getByLabel('Check fields of'), 'chat');
    await act.click(page.getByRole('button', { name: /^Add \d+ to dataset$/ }));
    await expect(page.getByText(/rows added: version 1 of the dataset/)).toBeVisible();
    await act.pause(2500);
  });

  test('09-prompt-lab: five runs of one prompt', async ({ page }) => {
    await signIn(page);
    const act = new Director(page);
    const session = new DemoSession(page);
    await page.goto(`/fleet?project=${TEAM}`);
    await act.nav('Prompt');
    await expect(page.getByRole('heading', { level: 1, name: 'Prompt lab' })).toBeVisible();
    await session.selectModel(MODEL);
    await act.pause(800);
    await act.click(page.getByRole('button', { name: /Run 5×/ }));
    await expect(page.getByText(/\d \/ 5 identical/)).toBeVisible({ timeout: LAB_TIMEOUT_MS });
    await act.pause(2500);
  });
});
