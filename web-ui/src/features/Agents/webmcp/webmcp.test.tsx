import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

import { localAgentTools } from '../catalog';
import { remoteMcpUrl } from '../connect';
import type { AgentCallResult } from '../contract';
import { getModelContext, type ModelContextTool } from './modelContext';

/** A stand-in for the browser's `document.modelContext`, following the draft's registerTool + AbortSignal contract. */
function installModelContext() {
  const tools = new Map<string, ModelContextTool>();
  const registerTool = vi.fn((tool: ModelContextTool, options?: { signal?: AbortSignal }) => {
    if (tools.has(tool.name)) {
      return Promise.reject(new DOMException('duplicate', 'InvalidStateError'));
    }

    tools.set(tool.name, tool);
    options?.signal?.addEventListener('abort', () => tools.delete(tool.name));

    return new Promise<undefined>(() => undefined);
  });

  Object.defineProperty(document, 'modelContext', { value: { registerTool }, configurable: true });

  return {
    tools,
    call: async (name: string, input: Record<string, unknown>) => {
      const tool = tools.get(name);

      if (!tool) {
        throw new Error(`${name} is not registered`);
      }

      return (await tool.execute(input)) as AgentCallResult;
    },
  };
}

afterEach(() => {
  delete (document as { modelContext?: unknown }).modelContext;
});

describe('WebMCP', () => {
  it('finds document.modelContext, then the legacy navigator alias', () => {
    const context = { registerTool: () => undefined };

    expect(getModelContext({ document: { modelContext: context } })).toBe(context);
    expect(getModelContext({ document: {}, navigator: { modelContext: context } })).toBe(context);
    expect(getModelContext({ document: { modelContext: {} } })).toBeUndefined();
  });

  it('registers local and page tools, runs them and shows the activity', async () => {
    mockApi(() => undefined);
    const browser = installModelContext();
    const user = userEvent.setup();
    const { router } = renderApp('/agents');

    await waitFor(() => {
      expect(browser.tools.size).toBe(localAgentTools.length + 2);
    });
    expect(browser.tools.has('dns_lookup')).toBe(false);
    expect(browser.tools.get('json_format')?.annotations).toEqual({ readOnlyHint: true, untrustedContentHint: false });
    expect(await screen.findByText(`${String(localAgentTools.length + 2)} tools registered`)).toBeInTheDocument();

    await expect(browser.call('json_format', { json: '[1,2]', minify: true })).resolves.toEqual({
      ok: true,
      tool: 'json_format',
      data: { output: '[1,2]' },
    });
    await expect(browser.call('json_format', { json: 1 })).resolves.toMatchObject({
      ok: false,
      error: { code: 'invalid_input' },
    });
    expect(await screen.findByText('invalid_input')).toBeInTheDocument();

    const listed = await browser.call('list_web_tools', { query: 'cron' });

    expect(listed).toMatchObject({
      ok: true,
      data: { tools: [{ id: 'cron-explainer', agent_tools: ['cron_explain'] }] },
    });
    await browser.call('open_web_tool', { id: 'cron-explainer' });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/tools/cron-explainer');
    });

    await act(() => router.navigate('/agents'));
    await user.click(await screen.findByRole('button', { name: 'Clear activity' }));
    expect(await screen.findByText('No agent has used a tool in this tab yet.')).toBeInTheDocument();
  });

  it('exposes server tools only after the person allows them, then unregisters everything when turned off', async () => {
    mockApi((url, init) =>
      url.endsWith('/api/v1/tools/dns/lookup')
        ? (JSON.parse(String(init?.body)) as { hostname: string }).hostname === 'example.com'
          ? { status: 200, body: { data: { hostname: 'example.com', cached: false, duration_ms: 3, results: [] } } }
          : {
              status: 422,
              body: {
                message: 'Invalid.',
                code: 'validation_failed',
                request_id: null,
                errors: { hostname: ['Not public.'] },
              },
            }
        : undefined,
    );
    const browser = installModelContext();
    const user = userEvent.setup();
    renderApp('/agents');

    await user.click(await screen.findByRole('checkbox', { name: 'Also allow tools that send input to the server' }));
    await waitFor(() => {
      expect(browser.tools.has('dns_lookup')).toBe(true);
    });
    expect(browser.tools.get('dns_lookup')?.annotations?.untrustedContentHint).toBe(true);
    expect(JSON.parse(localStorage.getItem('helpmedev.agents.v1') ?? '{}')).toEqual({
      enabled: true,
      serverTools: true,
    });

    await expect(browser.call('dns_lookup', { hostname: 'example.com', types: ['A'] })).resolves.toMatchObject({
      ok: true,
      data: { hostname: 'example.com' },
    });
    await expect(browser.call('dns_lookup', { hostname: 'localhost', types: ['A'] })).resolves.toMatchObject({
      ok: false,
      error: { code: 'invalid_input', details: [{ path: '/hostname', message: 'Not public.' }] },
    });
    await expect(browser.call('dns_lookup', { hostname: 'example.com', types: ['SRV'] })).resolves.toMatchObject({
      ok: false,
      error: { code: 'invalid_input', details: [{ path: '/types/0' }] },
    });

    await user.click(screen.getByRole('checkbox', { name: 'Let agents in this browser use local tools' }));
    await waitFor(() => {
      expect(browser.tools.size).toBe(0);
    });
  });

  it('offers the discovered-content tools only to server-tool permission, through the same REST endpoints', async () => {
    const requests: URL[] = [];

    mockApi((raw) => {
      const url = new URL(raw, 'http://localhost');

      if (!url.pathname.startsWith('/api/v1/content')) {
        return undefined;
      }

      requests.push(url);

      if (url.pathname === '/api/v1/content/topics') {
        return { status: 200, body: { data: { generated_at: '2026-12-01T00:00:00Z', topics: [], technologies: [] } } };
      }
      if (url.pathname === '/api/v1/content/sources') {
        return { status: 200, body: { data: [{ slug: 'go-blog', name: 'The Go Blog' }] } };
      }

      return {
        status: 200,
        body: {
          data: [{ id: '1', title: 'Go 1.27' }],
          meta: { current_page: 2, last_page: 3, per_page: 10, total: 25 },
        },
      };
    });
    const browser = installModelContext();
    const user = userEvent.setup();
    renderApp('/agents');

    await waitFor(() => {
      expect(browser.tools.has('dns_lookup')).toBe(false);
    });
    expect(browser.tools.has('content_search')).toBe(false);

    await user.click(await screen.findByRole('checkbox', { name: 'Also allow tools that send input to the server' }));
    await waitFor(() => {
      expect(browser.tools.has('content_search')).toBe(true);
    });
    expect(browser.tools.get('content_search')?.annotations?.untrustedContentHint).toBe(true);
    expect(browser.tools.get('content_search')?.annotations?.readOnlyHint).toBe(true);

    await expect(
      browser.call('content_search', { topic: ['cybersecurity', 'apis'], kind: 'advisory', since: '7d', page: 2 }),
    ).resolves.toMatchObject({
      ok: true,
      data: { data: [{ title: 'Go 1.27' }], meta: { page: 2, per_page: 10, total: 25, last_page: 3 } },
    });

    const search = requests.find((url) => url.pathname === '/api/v1/content');

    expect(search?.searchParams.getAll('topic[]')).toEqual(['cybersecurity', 'apis']);
    expect(search?.searchParams.get('kind')).toBe('advisory');
    expect(search?.searchParams.get('since')).toBe('7d');
    expect(search?.searchParams.get('page')).toBe('2');

    await expect(browser.call('content_topics', {})).resolves.toMatchObject({ ok: true, data: { topics: [] } });
    await expect(browser.call('content_sources', {})).resolves.toMatchObject({
      ok: true,
      data: { data: [{ slug: 'go-blog' }] },
    });

    // Closed schemas: a typo or a made-up topic is an error the model can read, not a silent no-op.
    await expect(browser.call('content_search', { topics: ['backend'] })).resolves.toMatchObject({
      ok: false,
      error: { code: 'invalid_input' },
    });
    await expect(browser.call('content_search', { topic: ['gardening'] })).resolves.toMatchObject({
      ok: false,
      error: { code: 'invalid_input', details: [{ path: '/topic/0' }] },
    });
  });

  it('builds the MCP endpoint from a relative or absolute API base', () => {
    expect(remoteMcpUrl('https://helpmedev.dev', '/api')).toBe('https://helpmedev.dev/api/v1/mcp');
    expect(remoteMcpUrl('https://helpmedev.dev/', 'https://api.helpmedev.dev/api/')).toBe(
      'https://api.helpmedev.dev/api/v1/mcp',
    );
  });
});
