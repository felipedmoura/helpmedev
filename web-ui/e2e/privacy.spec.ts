import { expect, test } from '@playwright/test';

/** Guards ADR 0003: client-side tools never call the API (beyond the footer health poll) or any third party. */
test('client-side tools make no data requests', async ({ page, baseURL }) => {
  // The dev server compiles each tool's chunk on first visit, so a full sweep is slow.
  test.setTimeout(900_000);

  const origin = new URL(baseURL ?? 'http://localhost:5173').origin;
  const offenders: string[] = [];

  page.on('request', (request) => {
    const url = new URL(request.url());

    if (url.protocol === 'data:' || url.protocol === 'blob:') {
      return;
    }
    if (url.origin !== origin) {
      offenders.push(`third party: ${request.url()}`);
    } else if (url.pathname.startsWith('/api/') && !/^\/api\/v1(\/health)?$/.test(url.pathname)) {
      offenders.push(`api: ${request.method()} ${url.pathname}`);
    }
  });

  // The footer polls the health endpoint on every page. It is allowed, but answering it locally keeps this sweep
  // (~115 page loads) from exhausting the API's per-IP rate limit and failing specs that run in parallel.
  await page.route('**/api/v1/health', (route) =>
    route.fulfill({ json: { data: { status: 'up', dependencies: [] } } }),
  );

  await page.goto('/');
  const hrefs = await page
    .locator('nav a[href^="/tools/"]')
    .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute('href') ?? ''))]);
  const clientTools = hrefs.filter((href) => href !== '/tools/dns-lookup');

  expect(clientTools.length).toBeGreaterThan(50);

  for (const href of clientTools) {
    await page.goto(href);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }

  expect(offenders).toEqual([]);
});
