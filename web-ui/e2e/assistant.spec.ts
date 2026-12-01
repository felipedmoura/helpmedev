import { expect, test } from '@playwright/test';

/**
 * The AI assistant (ADR 0027) in a real browser under the real CSP: the only origin besides this site is
 * api.anthropic.com, the person's own key travels there, and the text is masked before it leaves. The Anthropic API
 * is answered by the test, so no key is needed and nothing is billed.
 */
test('the assistant sends masked text to Anthropic only, with the person’s own key', async ({ page, baseURL }) => {
  // Built from parts so secret scanners do not mistake this fake key for a real one.
  const key = ['sk', 'ant', 'e2e-0123456789abcdefghij'].join('-');
  const origin = new URL(baseURL ?? 'http://localhost:5173').origin;
  const anthropic = 'https://api.anthropic.com';
  const foreign: string[] = [];
  const sent: { body: string; key: string | undefined }[] = [];
  // SDK 1.x sends API keys as `Authorization: Bearer`; older releases used `x-api-key`.
  const keyOf = (headers: Partial<Record<string, string>>): string | undefined =>
    headers['authorization']?.replace(/^Bearer /u, '') ?? headers['x-api-key'];
  const violations: string[] = [];
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'POST, OPTIONS',
  };

  page.on('request', (request) => {
    const url = new URL(request.url());

    if (url.protocol !== 'data:' && url.protocol !== 'blob:' && url.origin !== origin && url.origin !== anthropic) {
      foreign.push(request.url());
    }
  });
  page.on('console', (message) => {
    if (/content security policy|refused to/iu.test(message.text())) {
      violations.push(message.text());
    }
  });
  await page.route('**/api/v1/health', (route) =>
    route.fulfill({ json: { data: { status: 'up', dependencies: [] } } }),
  );
  await page.route(`${anthropic}/**`, async (route) => {
    const request = route.request();

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors });

      return;
    }

    sent.push({ body: request.postData() ?? '', key: keyOf(request.headers()) });
    await route.fulfill({
      status: 200,
      headers: { ...cors, 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'msg_e2e',
        type: 'message',
        role: 'assistant',
        model: 'claude-opus-5-5',
        content: [{ type: 'text', text: 'The request for [EMAIL_1] timed out talking to the database.' }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 900, output_tokens: 120, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }),
    });
  });

  await page.goto('/assistant');
  await page.getByRole('checkbox', { name: 'Turn on the assistant' }).check();
  await page.getByLabel('Anthropic API key').fill(key);
  await page.getByRole('button', { name: 'Use this key' }).click();

  await page
    .getByRole('textbox', { name: 'Material' })
    .fill('ERROR db timeout for ana@example.com while loading the cart');
  await expect(page.getByText('1 item will be masked before sending.')).toBeVisible();
  expect(sent).toEqual([]);

  await page.getByRole('button', { name: 'Explain' }).click();
  await expect(page.getByText(/timed out talking to the database/u)).toBeVisible({ timeout: 30_000 });

  expect(sent).toHaveLength(1);
  expect(sent[0]?.key).toBe(key);
  expect(sent[0]?.body).toContain('[EMAIL_1]');
  expect(sent[0]?.body).not.toContain('ana@example.com');
  expect(sent[0]?.body).toMatch(/untrusted_data id=/u);

  // Clearing stored data forgets the key (it lives in sessionStorage by default).
  await page.goto('/privacy');
  await page.getByRole('button', { name: /Clear/u }).click();
  expect(await page.evaluate(() => sessionStorage.getItem('helpmedev.ai.key'))).toBeNull();

  expect(foreign).toEqual([]);
  expect(violations).toEqual([]);
});
