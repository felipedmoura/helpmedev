import { expect, test } from '@playwright/test';

/**
 * Smart search (ADR 0026) in a real browser: the model is downloaded from this site only, the page's CSP lets it run,
 * the next visit reads it from Cache Storage instead of the network, and turning it off removes it.
 */
test('smart search runs a model downloaded from this site only', async ({ page, baseURL }) => {
  test.setTimeout(600_000);

  const origin = new URL(baseURL ?? 'http://localhost:5173').origin;
  const foreign: string[] = [];
  const modelRequests: string[] = [];
  const violations: string[] = [];

  page.on('request', (request) => {
    const url = new URL(request.url());

    if (url.protocol === 'data:' || url.protocol === 'blob:') {
      return;
    }

    if (url.origin !== origin) {
      foreign.push(request.url());
    } else if (url.pathname.startsWith('/models/')) {
      modelRequests.push(url.pathname);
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

  await page.goto('/');
  // Cache Storage and Web Crypto exist only in secure contexts: HTTPS or localhost. The Compose service name
  // (http://web-ui:8080) is neither; run this spec against localhost or an HTTPS deployment.
  test.skip(!(await page.evaluate(() => window.isSecureContext)), 'needs a secure context (HTTPS or localhost)');
  await expect(page.getByRole('checkbox', { name: /Smart search/u })).not.toBeChecked();
  expect(modelRequests).toEqual([]);

  // Turning it on downloads the model (about 150 MB) and loads it in a worker.
  await page.getByRole('checkbox', { name: /Smart search/u }).check();
  await expect(page.getByText('On', { exact: true })).toBeVisible({ timeout: 480_000 });
  expect(modelRequests.some((path) => path.endsWith('/onnx/model_quantized.onnx'))).toBe(true);

  // A question with no word in common with the tool: the model has to understand it.
  await page.getByRole('searchbox', { name: 'Search tools' }).fill('keep my users passwords safe in the database');
  await expect(page.getByRole('heading', { level: 2, name: '12 tools' })).toBeVisible({ timeout: 60_000 });
  await expect(
    page
      .getByRole('main')
      .getByRole('link', { name: /Bcrypt|Password/u })
      .first(),
  ).toBeVisible();

  // Next visit: the files come from Cache Storage, not from the network.
  modelRequests.length = 0;
  await page.reload();
  await expect(page.getByText('On', { exact: true })).toBeVisible({ timeout: 120_000 });
  expect(modelRequests.filter((path) => path.endsWith('.onnx') || path.endsWith('.wasm'))).toEqual([]);

  // Turning it off removes what was stored.
  await page.getByRole('button', { name: 'Turn off and remove the download' }).click();
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).includes('semantic-search-model')))
    .toBe(false);

  expect(foreign).toEqual([]);
  expect(violations).toEqual([]);
});
