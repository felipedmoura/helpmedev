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

  it('builds the MCP endpoint from a relative or absolute API base', () => {
    expect(remoteMcpUrl('https://helpmedev.dev', '/api')).toBe('https://helpmedev.dev/api/v1/mcp');
    expect(remoteMcpUrl('https://helpmedev.dev/', 'https://api.helpmedev.dev/api/')).toBe(
      'https://api.helpmedev.dev/api/v1/mcp',
    );
  });
});
