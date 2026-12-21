import { expect, test, type Locator } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DemoSession } from './DemoSession';

/**
 * The screenshots of the platform README, on a stack with the demo data
 * and the gates of demo.spec.ts (run it first). It runs only with
 * E2E_SCREENSHOTS=1, so a normal e2e run does not write files.
 *
 *   E2E_SCREENSHOTS=1 E2E_PASSWORD=... npx playwright test e2e/screenshots.spec.ts
 */
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const OUT = process.env.E2E_SCREENSHOT_DIR ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../evenbeam-platform/docs/images');

type Gate = { id: number; run_id: string | null; verdict: string | null; suite: string };

test.describe('README screenshots', () => {
  test.skip(process.env.E2E_SCREENSHOTS !== '1', 'Set E2E_SCREENSHOTS=1 to write the README screenshots.');
  test.skip(!ADMIN_PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

  test('six screens of the release flow', async ({ page }) => {
    const session = new DemoSession(page);
    await session.signIn(ADMIN, ADMIN_PASSWORD);
    const response = await page.request.get('/api/v1/gates?limit=200');
    expect(response.ok()).toBeTruthy();
    const gates: Gate[] = (await response.json()).filter((gate: Gate) => gate.suite.startsWith('chat@'));
    const pass = gates.find((gate) => gate.verdict === 'PASS');
    const fail = gates.find((gate) => gate.verdict === 'FAIL');
    expect(pass && fail, 'run demo.spec.ts first: it makes a PASS and a FAIL gate').toBeTruthy();

    // Each screen is taken when its own mark shows and the network is idle.
    const shoot = async (url: string, ready: Locator, file: string) => {
      await page.goto(url);
      await expect(ready.first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      await page.screenshot({ path: path.join(OUT, file), fullPage: false });
    };
    const title = (name: string | RegExp) => page.getByRole('heading', { level: 1, name });

    // The demo data is in the project of the team "support".
    const project = 'project=support';
    await shoot(`/fleet?${project}`, title('Fleet'), 'fleet.png');
    await shoot(`/gates/${pass!.id}?${project}`, page.getByText(/checks passed/), 'gate-run.png');
    await shoot(`/gates/compare?a=${fail!.id}&b=${pass!.id}&${project}`, page.getByText('Results'), 'gate-compare.png');
    await shoot(`/studio?run=${pass!.run_id}&${project}`, page.getByLabel('status succeeded'), 'studio.png');
    await shoot(`/datasets?${project}`, title('Datasets'), 'datasets.png');
    await shoot(`/providers?${project}`, title('Providers'), 'providers.png');
  });
});
