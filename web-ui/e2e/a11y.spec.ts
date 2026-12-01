import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Automated WCAG 2.2 AA checks (axe-core) on every page of the catalog, in both
 * color schemes. Tool pages are discovered from the home page, so new tools
 * are covered without editing this file. Automated checks catch roughly a third
 * of accessibility issues; they complement, not replace, manual review.
 */

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoViolations(page: Page) {
  // Entrance animations fade content in; axe would measure contrast mid-fade and report false positives.
  // Infinite animations (the logo) never finish, so only finite ones are awaited.
  // Bounded: a paused animation never settles and would otherwise hang the whole run.
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
          .map((animation) => animation.finished.catch(() => undefined)),
      ),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]),
  );

  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = results.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
  }));

  expect(summary).toEqual([]);
}

async function discoverPaths(page: Page): Promise<string[]> {
  await page.goto('/');
  // The dev server may reload once after optimizing dependencies; wait until the page is stable.
  await page.waitForLoadState('networkidle');
  await page
    .getByRole('main')
    .getByRole('link', { name: /JSON Formatter/ })
    .waitFor();

  const hrefs = await page
    .locator('a[href^="/tools/"], a[href^="/categories/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));

  return [
    '/',
    '/?q=zzzz',
    '/does-not-exist',
    '/resources',
    '/discover',
    '/discover?view=directory',
    '/workbench',
    '/privacy',
    '/roadmap',
    '/agents',
    ...new Set(hrefs),
  ];
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${colorScheme})`, () => {
    test.use({ colorScheme });

    // Every page polls the health endpoint from the footer. Two sweeps of the whole catalog would exhaust the API's
    // per-IP rate limit and make later specs fail with 429, so it is answered locally (as in privacy.spec.ts). The
    // footer still renders its real "operational" state, which is what axe checks.
    test.beforeEach(async ({ page }) => {
      await page.route('**/api/v1/health', (route) =>
        route.fulfill({ json: { data: { status: 'up', dependencies: [] } } }),
      );
    });

    test('every page passes axe WCAG 2.2 AA checks', async ({ page }) => {
      const paths = await discoverPaths(page);

      // About 4 s per page on the dev server, with headroom; the catalog keeps growing.
      test.setTimeout(Math.max(480_000, paths.length * 8_000));

      for (const path of paths) {
        await test.step(path, async () => {
          await page.goto(path);
          await page.getByRole('main').waitFor();
          // Lazily loaded tools render inside the main landmark after their chunk arrives.
          await page.waitForLoadState('networkidle');
          await expectNoViolations(page);
        });
      }
    });
  });
}
