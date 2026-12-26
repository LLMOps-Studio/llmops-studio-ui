import { defineConfig, devices } from '@playwright/test';

/**
 * The demo flow against a running UI and studio-core (see README, "End-to-end
 * demo"). E2E_BASE_URL is the UI; it sends /api to studio-core.
 */
export default defineConfig({
  testDir: './e2e',
  // A real model on a small machine is slow: scripts/e2e.sh sets longer times.
  timeout: Number(process.env.E2E_TEST_TIMEOUT_S ?? 600) * 1000,
  expect: { timeout: Number(process.env.E2E_EXPECT_TIMEOUT_S ?? 15) * 1000 },
  retries: 0,
  reporter: [['list']],
  use: {
    // A click on something that is not there fails here, not at the end of the test.
    actionTimeout: Number(process.env.E2E_EXPECT_TIMEOUT_S ?? 60) * 1000,
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
});
