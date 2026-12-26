import { expect, test } from '@playwright/test';
import { DemoSession } from './DemoSession';
import { GateRows } from './GateRows';
import { MainNav } from './MainNav';

/**
 * The demo script of evenbeam-platform/docs/demo.md, on a running stack with
 * the demo data (make demo). E2E_REAL=1 also checks the verdicts that only
 * a real llama3.2:3b gives: v1 FAIL, v2 PASS.
 */
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'demo-password-1';
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';
const REAL = process.env.E2E_REAL === '1';
const GATE_TIMEOUT_MS = Number(process.env.E2E_GATE_TIMEOUT_S ?? 600) * 1000;
const LAB_TIMEOUT_MS = Number(process.env.E2E_LAB_TIMEOUT_S ?? 300) * 1000;
// The demo team; its team project has the same slug.
const TEAM = 'support';
// A small chat golden set: fewer rows than the suite needs for a verdict.
const GOLDEN = [
  { id: 'g1', question: 'Can I get a refund on day 3 with 20 API calls?', label: 'no' },
  { id: 'g2', question: 'Can I get a refund on day 30 with 10 API calls?', label: 'no' },
  { id: 'g3', question: 'Can I get a refund on day 10 with 900 API calls?', label: 'no' },
  { id: 'g4', question: 'Can I get a refund on day 1 with no API calls?', label: 'yes' },
  { id: 'g5', question: 'Can I get a refund on day 20 with 5 API calls?', label: 'no' },
]
  .map((row) => JSON.stringify(row))
  .join('\n');
const BOT = 'refund-bot';

test.describe.configure({ mode: 'serial' });

test.describe('demo script', () => {
  test.skip(!ADMIN_PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

  test('1-5: sign in, how to use, team, agent, version, labs, catalogs', async ({ page }) => {
    const session = new DemoSession(page);
    const agent = `demo-${Date.now().toString(36)}`;

    await test.step('2. sign in and how to use', async () => {
      await session.signIn(ADMIN, ADMIN_PASSWORD);
      // The first sign-in opens Fleet, not How to use; How to use is in the ? menu.
      // The checklist hides when all five steps are done (a stack used before).
      const fleet: { stage: string }[] = await (await page.request.get('/api/v1/fleet')).json();
      if (!fleet.some((entry) => entry.stage === 'production')) {
        await expect(page.getByText(/Setup \d of 5/)).toBeVisible();
      }
      await session.open('How to use', 'What Evenbeam does');
      await page.getByRole('navigation', { name: 'Documentation' }).getByRole('link', { name: 'Words' }).click();
      await expect(page.getByText(/the pessimistic end of the Wilson interval/)).toBeVisible();
      // The demo works in the team's project, not in the admin's personal one.
      await session.chooseProject(TEAM);
    });

    await test.step('3. team with a lead and a viewer, new agent and version', async () => {
      // The page has the name of the chosen team as its title.
      await (await new MainNav(page).link('Teams')).click();
      await page.getByRole('list', { name: 'Teams' }).getByRole('button', { name: /^Customer Support/ }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Customer Support' })).toBeVisible();
      const members = page.getByRole('table', { name: /^Members of / });
      await expect(members.getByText('lena', { exact: true }).first()).toBeVisible();
      await expect(members.getByText('vic', { exact: true }).first()).toBeVisible();
      await session.open('Agents', 'Agents');
      await page.getByLabel('Project', { exact: true }).selectOption(TEAM);
      await page.getByLabel('Agent slug').fill(agent);
      await page.getByRole('button', { name: 'Register' }).click();
      await expect(page.getByText('Next step: create the first version below.')).toBeVisible();
      await session.selectModel(MODEL);
      await page.getByLabel('System prompt').fill('Answer yes or no.');
      await page.getByRole('button', { name: 'Create version' }).click();
      await expect(page.getByText(`${TEAM}/${agent}@v1 created.`)).toBeVisible();
    });

    await test.step('4. each lab does one job', async () => {
      await session.open('Prompt', 'Prompt lab');
      await session.selectModel(MODEL);
      await page.getByRole('button', { name: /Run 5×/ }).click();
      await expect(page.getByText(/\d \/ 5 identical/)).toBeVisible({ timeout: LAB_TIMEOUT_MS });

      await session.open('Schema', 'Schema lab');
      await session.selectModel(MODEL);
      await page.getByRole('button', { name: 'Extract' }).click();
      // The mock model (CI) answers with an echo, not with the JSON of the order.
      if (MODEL !== 'mock') await expect(page.getByText(/"order_id": "ORD-88213"/)).toBeVisible({ timeout: LAB_TIMEOUT_MS });

      await session.open('Memory', 'Memory lab');
      await session.selectModel(MODEL);
      await page.getByRole('button', { name: 'Send' }).click();
      await expect(page.getByRole('button', { name: /Accurate/ })).toBeVisible({ timeout: LAB_TIMEOUT_MS });
      // A bad turn goes into a golden set: version 1 of a new dataset.
      await page.getByRole('button', { name: /Wrong/ }).click();
      await page.getByLabel('Dataset name').fill(`${agent}-memory`);
      await page.getByRole('button', { name: /Add to golden set/ }).click();
      await expect(page.getByText(`Dataset ${agent}-memory v1 saved with 1 row.`)).toBeVisible();

      await session.open('Review', 'Review lab');
      await session.selectModel(MODEL);
      await page.getByRole('button', { name: /Run review/ }).click();
      if (MODEL === 'mock') {
        // The mock model writes no review JSON: the lab says so.
        await expect(page.getByRole('alert').filter({ hasText: 'not a review' })).toBeVisible({ timeout: LAB_TIMEOUT_MS });
      } else {
        // The analyzer row names its source. The model may repeat the rule in a row of its own.
        const banditRow = page.getByRole('row').filter({ hasText: 'B608' }).filter({ hasText: 'bandit' });
        await expect(banditRow.first()).toBeVisible({ timeout: LAB_TIMEOUT_MS });
      }

      await session.open('RAG', 'RAG lab');
      await session.selectModel(MODEL);
      await page.getByLabel('Chunk sizes').fill('200');
      await page.getByRole('button', { name: /Run grid · 1 config/ }).click();
      await expect(page.getByText('Best config')).toBeVisible({ timeout: LAB_TIMEOUT_MS });
    });

    await test.step('4b. a lab as a studio node: save, run, undo, save v2, run, compare', async () => {
      const flow = `${agent}-flow`;
      const runAndWait = async () => {
        await page.getByRole('region', { name: 'State' }).getByRole('button', { name: 'Run', exact: true }).click();
        await expect(page.getByLabel('status succeeded')).toHaveCount(0);
        await expect(page.getByLabel('status succeeded')).toBeVisible({ timeout: LAB_TIMEOUT_MS });
      };
      await page.goto('/studio?add=memory_chat');
      await page.getByLabel('Workflow name').fill(flow);
      await page.getByLabel(/^Message/).fill('My name is Elif and I live in Izmir.');
      await page.getByLabel(/^Model/).fill(MODEL);
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.getByLabel('Version note').fill('first');
      await page.getByRole('button', { name: 'Save version' }).click();
      await expect(page.getByText(`${flow} v1 saved.`)).toBeVisible();
      await runAndWait();

      // An edit marks the workflow unsaved; Ctrl+Z takes it back, Ctrl+Shift+Z again.
      await page.getByLabel(/^Message/).fill('Where do I live?');
      await expect(page.getByText('Unsaved changes')).toBeVisible();
      await page.waitForTimeout(600);
      await page.getByRole('button', { name: 'Undo' }).focus();
      await page.keyboard.press('ControlOrMeta+z');
      await expect(page.getByText('Unsaved changes')).toHaveCount(0);
      await page.keyboard.press('ControlOrMeta+Shift+z');
      await expect(page.getByText('Unsaved changes')).toBeVisible();

      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.getByLabel('Version note').fill('ask for the fact');
      await page.getByRole('button', { name: 'Save version' }).click();
      await expect(page.getByText(`${flow} v2 saved.`)).toBeVisible();
      await runAndWait();

      await page.locator('a[href^="/runs?workflow="]').click();
      await expect(page.getByText(`${flow}@v2`)).toBeVisible();
      await page.getByRole('checkbox').nth(0).check();
      await page.getByRole('checkbox').nth(1).check();
      await page.getByRole('button', { name: /Compare/ }).click();
      const setting = page.getByRole('row').filter({ hasText: 'message' });
      await expect(setting).toContainText('Where do I live?');
      await expect(setting).toContainText('My name is Elif');
    });

    await test.step('5. datasets and prompts', async () => {
      await session.open('Datasets', 'Datasets');
      await page.getByRole('button', { name: /^Built-in suites/ }).click();
      await expect(page.getByRole('cell', { name: 'chat@1' })).toBeVisible();
      await session.open('Prompts', 'Prompts');
      await expect(page.getByRole('table', { name: 'Saved prompts' }).getByText('refund-answer').first()).toBeVisible();
    });

    await test.step('5b. a golden set: upload, fix a row, gate on the new version', async () => {
      const golden = `${agent}-golden`;
      await session.open('Datasets', 'Datasets');
      await page.getByLabel('Name').fill(golden);
      await page.getByLabel('File', { exact: true }).setInputFiles({ name: 'golden.jsonl', mimeType: 'application/jsonl', buffer: Buffer.from(GOLDEN) });
      await page.getByLabel('Check for suite').selectOption('chat');
      await page.getByRole('button', { name: 'Upload', exact: true }).click();
      await expect(page.getByText(`${golden} v1 uploaded.`)).toBeVisible();

      await page.getByRole('button', { name: 'Edit row 1' }).click();
      await page.getByLabel('Row 1 JSON').fill('{"id": "g1", "question": "Can I get a refund on day 3 with 20 API calls?", "label": "yes"}');
      await page.getByRole('button', { name: 'Apply' }).click();
      await page.getByLabel('Note').fill('row 1 had the wrong label');
      await page.getByRole('button', { name: 'Save as new version' }).click();
      await expect(page.getByText('Version 2 saved.')).toBeVisible();

      await session.openVersion(TEAM, agent, 1, 'settings');
      await page.locator('div').filter({ has: page.getByRole('heading', { name: 'Gate settings' }) }).getByRole('button', { name: 'Edit', exact: true }).last().click();
      await page.getByLabel('Agent suite').selectOption('chat');
      await page.getByLabel('Dataset', { exact: true }).selectOption({ label: golden });
      await page.getByLabel('Dataset version').selectOption({ label: 'v2 · 5 rows · row 1 had the wrong label' });
      await page.getByRole('button', { name: 'Save gate settings' }).click();
      await expect(page.getByText('Gate settings saved. The next gate uses them.')).toBeVisible();
      await page.getByRole('tab', { name: /^Gates/ }).click();
      await expect(page.getByText(`Dataset ${golden}@2 and the agent's gate settings.`)).toBeVisible();

      // Five rows are fewer than the suite's minimum: the verdict shows that
      // the gate read the uploaded version, not the 40 rows of the suite file.
      await page.getByRole('button', { name: 'Run gate' }).click();
      await expect(page).toHaveURL(/\/gates\/\d+(\?|$)/);
      await expect(page.getByText('NOT ENOUGH DATA').first()).toBeVisible({ timeout: GATE_TIMEOUT_MS });
    });
  });

  test('6-8: gate v1 and v2, promotion, studio', async ({ page }) => {
    const session = new DemoSession(page);
    await session.signIn('lena', DEMO_PASSWORD);
    await GateRows.apply(['lena', DEMO_PASSWORD], TEAM, BOT, 'chat');

    const verdicts: Record<number, string> = {};
    for (const number of [1, 2]) {
      await test.step(`6. gate of v${number}`, async () => {
        await session.openVersion(TEAM, BOT, number, 'gates');
        await page.getByLabel('Suite', { exact: true }).selectOption('chat');
        await page.getByRole('button', { name: 'Run gate' }).click();
        await expect(page).toHaveURL(/\/gates\/\d+(\?|$)/);
        const banner = page.getByText(/checks passed|checks did not pass|stopped with an error/);
        await expect(banner).toBeVisible({ timeout: GATE_TIMEOUT_MS });
        const text = (await banner.textContent()) ?? '';
        verdicts[number] = text.includes('did not pass') ? 'FAIL' : text.includes('error') ? 'ERROR' : 'PASS';
      });
    }
    if (REAL) expect(verdicts).toEqual({ 1: 'FAIL', 2: 'PASS' });

    await test.step('8. the gate is a workflow in the studio', async () => {
      await page.getByRole('link', { name: 'Open in Studio' }).click();
      await expect(page.getByLabel('status succeeded').first()).toBeVisible();
      await expect(page.getByRole('region', { name: 'State' }).getByRole('button', { name: 'Edit and run' })).toBeVisible();
    });

    await test.step('7. promotion needs a PASS', async () => {
      for (const number of [1, 2]) {
        await session.openVersion(TEAM, BOT, number);
        const candidate = page.getByRole('button', { name: 'Make candidate' });
        if (await candidate.isVisible()) {
          await candidate.click();
          await page.getByRole('button', { name: 'Confirm' }).click();
          await expect(page.getByText(`v${number} is now candidate.`)).toBeVisible();
        }
        const promote = page.getByRole('button', { name: 'Promote to production' });
        if (!(await promote.isVisible())) continue; // already in production
        await promote.click();
        await page.getByLabel('Decision note for production').fill(`gate of v${number}: ${verdicts[number]}`);
        await page.getByRole('button', { name: 'Confirm' }).click();
        if (verdicts[number] === 'PASS') {
          await expect(page.getByText(`v${number} is now production.`)).toBeVisible();
          await expect(page.getByText(`gate of v${number}: PASS`, { exact: true })).toBeVisible();
          await page.getByRole('tab', { name: /^Versions/ }).click();
          await expect(page.getByLabel('Export text')).toContainText('chat.completions.create');
        } else await expect(page.getByText(/production needs PASS/)).toBeVisible();
      }
    });

    await test.step('7b. compare the gates of v1 and v2', async () => {
      await session.openVersion(TEAM, BOT, 2, 'versions');
      await page.getByLabel('Version A').selectOption('1');
      await page.getByLabel('Version B').selectOption('2');
      await page.getByRole('button', { name: 'Compare versions' }).click();
      await expect(page.getByRole('heading', { name: 'Compare gates' })).toBeVisible();
      await expect(page.getByText(/Spec fields that differ \(\d+\)/)).toBeVisible();
      await expect(page.getByRole('cell', { name: 'verdict' })).toBeVisible();
    });
    await session.signOut();
  });

  test('9-10: observability and viewer access', async ({ page }) => {
    const session = new DemoSession(page);
    await session.signIn('vic', DEMO_PASSWORD);

    await test.step('9. observability shows the gateway numbers', async () => {
      await session.open('Observability', 'Observability');
      await expect(page.getByText('Gateway overhead p95')).toBeVisible();
      await expect(page.getByText(MODEL, { exact: true }).first()).toBeVisible();
    });

    await test.step('10. a viewer reads but does not act', async () => {
      await session.openVersion(TEAM, BOT, 2, 'gates');
      await expect(page.getByRole('button', { name: 'Run gate' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Promote|Retire|Make candidate/ })).toHaveCount(0);
      // A viewer may write in a personal project, not in the team's project.
      await session.chooseProject(TEAM);
      await session.open('Agents', 'Agents');
      // The register form offers only the projects where the user may write.
      const projects = page.getByLabel('Project', { exact: true }).locator('option');
      await expect(projects.filter({ hasText: /personal/ })).toHaveCount(1);
      await expect(projects.filter({ hasText: /Customer Support/ })).toHaveCount(0);
    });
    await session.signOut();
  });
});
