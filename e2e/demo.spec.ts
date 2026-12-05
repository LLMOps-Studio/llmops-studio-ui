import { expect, test } from '@playwright/test';
import { StudioSeed } from './StudioSeed';

const USERNAME = process.env.E2E_USERNAME ?? 'admin';
const PASSWORD = process.env.E2E_PASSWORD ?? '';
const MODEL = process.env.E2E_MODEL ?? 'mock';
const GATE_TIMEOUT_MS = Number(process.env.E2E_GATE_TIMEOUT_S ?? 300) * 1000;

test.describe('release demo', () => {
  test.skip(!PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

  test('sign in, gate a new version, read the report, open its workflow', async ({ page, request }) => {
    const seed = new StudioSeed(request, MODEL);
    await seed.signIn(USERNAME, PASSWORD);
    await seed.createAgent();

    await test.step('sign in', async () => {
      await page.goto('/fleet');
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
      await page.getByLabel('Username').fill(USERNAME);
      await page.getByLabel('Password').fill(PASSWORD);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page.getByRole('heading', { name: 'Fleet' })).toBeVisible();
    });

    await test.step('the new version is in the fleet', async () => {
      await page.getByRole('link', { name: seed.ref }).click();
      await expect(page.getByRole('heading', { name: `${seed.team}/${seed.agent}`, exact: true })).toBeVisible();
    });

    await test.step('run the chat gate', async () => {
      await page.getByLabel('Suite').selectOption('chat');
      await page.getByRole('button', { name: 'Run gate' }).click();
      await expect(page).toHaveURL(/\/gates\/\d+$/);
      await expect(page.getByRole('heading', { name: seed.ref, exact: true })).toBeVisible();
    });

    await test.step('the gate ends with a verdict and its checks', async () => {
      const banner = page.getByText(/checks passed|checks did not pass|stopped with an error/);
      await expect(banner).toBeVisible({ timeout: GATE_TIMEOUT_MS });
      await expect(page.getByRole('button', { name: 'Report.md' })).toBeEnabled();
      await expect(page.getByText('Workflow nodes')).toBeVisible();
    });

    await test.step('open the workflow of the gate in the studio', async () => {
      await page.getByRole('link', { name: 'Open in Studio' }).click();
      await expect(page.getByText(/Graph valid · \d+ nodes/)).toBeVisible();
      await expect(page.getByText('Read-only: the graph of a run.')).toBeVisible();
    });

    await test.step('sign out', async () => {
      await page.getByRole('button', { name: 'Sign out' }).click();
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    });
  });
});
