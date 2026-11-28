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

  const hrefs = await page
    .locator('a[href^="/tools/"], a[href^="/categories/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));

  return ['/', '/?q=zzzz', '/does-not-exist', ...new Set(hrefs)];
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${colorScheme})`, () => {
    test.use({ colorScheme });

    test('every page passes axe WCAG 2.2 AA checks', async ({ page }) => {
      test.setTimeout(120_000);

      for (const path of await discoverPaths(page)) {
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
