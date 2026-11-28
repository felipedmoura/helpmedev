import { expect, test } from '@playwright/test';

test('reports a healthy API', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Small tools for everyday dev work.');
  await expect(page.getByText('All systems operational')).toBeVisible({ timeout: 15_000 });
});

test('finds and runs a local tool', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('searchbox', { name: 'Search tools' }).fill('json');
  await page
    .getByRole('main')
    .getByRole('link', { name: /JSON Formatter/ })
    .click();

  await expect(page).toHaveURL(/\/tools\/json-formatter$/);
  await page.getByRole('textbox', { name: 'JSON input' }).fill('{"b":2,"a":1}');
  await page.getByRole('checkbox', { name: 'Sort keys' }).check();

  await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('{\n  "a": 1,\n  "b": 2\n}');
});

test('resolves DNS records through the API', async ({ page }) => {
  await page.goto('/tools/dns-lookup');

  await page.getByRole('textbox', { name: 'Domain' }).fill('example.com');
  await page.getByRole('button', { name: 'Look up' }).click();

  const aRow = page.getByRole('row', { name: /^A\b/ });
  await expect(aRow).toBeVisible({ timeout: 15_000 });
  await expect(aRow.getByText('Found')).toBeVisible();
});

test('remembers the selected language', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('combobox', { name: 'Language' }).click();
  await page.getByRole('option', { name: 'Français' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Formateurs' })).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
});

test('serves a not-found page for unknown tools', async ({ page }) => {
  await page.goto('/tools/nope');

  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('evaluates regular expressions in a worker and stops runaway patterns', async ({ page }) => {
  await page.goto('/tools/regex-tester');

  await expect(page.getByText('2 matches')).toBeVisible();

  await page.getByRole('textbox', { name: 'Pattern' }).fill('^(a+)+$');
  await page.getByRole('textbox', { name: 'Test text' }).fill(`${'a'.repeat(40)}!`);

  await expect(page.getByRole('alert')).toContainText('was stopped', { timeout: 5_000 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Regex Tester');
});

test('browses the curated catalog served from PostgreSQL', async ({ page }) => {
  await page.goto('/discover');

  await expect(page.getByRole('link', { name: /^Laravel/ })).toBeVisible();

  await page.getByRole('button', { name: /^API/ }).click();
  await expect(page).toHaveURL(/kind=api/);
  await expect(page.getByRole('link', { name: /JSONPlaceholder/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Laravel/ })).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Language' }).click();
  await page.getByRole('option', { name: 'Português' }).click();
  await expect(page.getByText('API REST falsa e gratuita para testes e protótipos.')).toBeVisible();
});
