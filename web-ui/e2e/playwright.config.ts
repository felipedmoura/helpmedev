import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against a running stack (no mocks): browser -> web-ui -> api -> netkit -> DNS.
 * Run with `make e2e` (dev stack) or set E2E_BASE_URL.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const origin = new URL(baseURL);
// Cache Storage and Web Crypto (smart search) need a secure context. localhost and HTTPS are; the Compose service
// name (http://web-ui:8080) is not, so the test browser is told to treat that origin as secure.
const secure = origin.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(origin.hostname);

export default defineConfig({
  testDir: '.',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    launchOptions: { args: secure ? [] : [`--unsafely-treat-insecure-origin-as-secure=${origin.origin}`] },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
