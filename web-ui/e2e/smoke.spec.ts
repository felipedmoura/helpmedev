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
  await page.goto('/tools');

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

test('shows the discovery feed, or says honestly that nothing was collected yet', async ({ page }) => {
  await page.goto('/discover');

  await expect(page.getByRole('heading', { level: 1, name: 'Discover' })).toBeVisible();
  await expect(page.getByRole('radio', { name: "What's new", checked: true })).toBeVisible();
  // Content depends on what the sources returned; either answer is correct, an empty or broken page is not.
  await expect(page.locator('#discover-results')).toContainText(/\d+ items?|Loading/);
  await expect(page.getByText('Where does this come from?')).toBeVisible();
});

test('browses the curated catalog served from PostgreSQL', async ({ page }) => {
  await page.goto('/discover?view=directory');

  await expect(page.getByRole('link', { name: /^Laravel/ })).toBeVisible();

  await page.getByRole('button', { name: /^API/ }).click();
  await expect(page).toHaveURL(/kind=api/);
  await expect(page.getByRole('link', { name: /JSONPlaceholder/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Laravel/ })).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Language' }).click();
  await page.getByRole('option', { name: 'Português' }).click();
  await expect(page.getByText('API REST falsa e gratuita para testes e protótipos.')).toBeVisible();
});

test('lets an in-browser agent use tools through WebMCP', async ({ page }) => {
  // Stand-in for a browser with WebMCP (document.modelContext, W3C WebML CG draft), installed before the app loads.
  await page.addInitScript(() => {
    const tools = new Map<string, { execute: (input: unknown) => Promise<unknown> }>();
    const registerTool = (
      tool: { name: string; execute: (input: unknown) => Promise<unknown> },
      options?: { signal?: AbortSignal },
    ) => {
      tools.set(tool.name, tool);
      options?.signal?.addEventListener('abort', () => tools.delete(tool.name));

      return new Promise(() => undefined);
    };

    Object.defineProperty(document, 'modelContext', { value: { registerTool } });
    Object.defineProperty(window, '__agentCall', {
      value: (name: string, input: unknown) => tools.get(name)?.execute(input),
    });
  });
  await page.goto('/agents');

  await expect(page.getByText('WebMCP available')).toBeVisible();
  await expect(page.getByText(/tools registered$/)).toBeVisible();

  const result = await page.evaluate(() =>
    (window as unknown as { __agentCall: (name: string, input: unknown) => Promise<unknown> }).__agentCall(
      'br_document_validate',
      {
        kind: 'cpf',
        values: ['529.982.247-25'],
      },
    ),
  );

  expect(result).toMatchObject({ ok: true, data: { valid: 1 } });
  await expect(page.getByRole('list', { name: 'Activity in this tab' })).toContainText('br_document_validate');
});

test('serves the agent discovery files and the MCP endpoint', async ({ request }) => {
  expect(await (await request.get('/llms.txt')).text()).toContain('## Agent tools');
  expect((await (await request.get('/agent-tools.json')).json()) as { tools: unknown[] }).toMatchObject({
    version: '1.0.0',
  });

  const response = await request.post('/api/v1/mcp', {
    headers: {
      'MCP-Protocol-Version': '2026-07-28',
      'Mcp-Method': 'tools/list',
      Accept: 'application/json, text/event-stream',
    },
    data: {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/list',
      params: {
        _meta: {
          'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      },
    },
  });

  expect(response.status()).toBe(200);
  expect(
    ((await response.json()) as { result: { tools: { name: string }[] } }).result.tools.map((tool) => tool.name),
  ).toContain('dns_lookup');
});
