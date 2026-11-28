import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against a running stack (no mocks): browser -> web-ui -> api -> netkit -> DNS.
 * Run with `make e2e` (dev stack) or set E2E_BASE_URL.
 */
export default defineConfig({
  testDir: '.',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
