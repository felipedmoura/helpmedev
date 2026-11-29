import { describe, expect, it } from 'vitest';

import { buildAgentCatalog, buildLlmsTxt, type AgentToolEntry } from './agents';

const tool: AgentToolEntry = {
  name: 'json_format',
  title: 'Format JSON',
  description: 'Pretty-prints JSON.\nKeeps numbers.',
  group: 'data',
  runtime: 'local',
  webToolId: 'json-formatter',
  inputSchema: { type: 'object', properties: {} },
  outputSchema: { type: 'object', properties: {} },
  annotations: { readOnlyHint: true },
  examples: [{ summary: 'x', input: { json: '{}' } }],
};

describe('agent files', () => {
  it('builds a catalog with absolute links when the site URL is known', () => {
    const catalog = JSON.parse(buildAgentCatalog([tool], '1.0.0', 'https://helpmedev.dev')) as {
      version: string;
      transports: { mcpHttp: { url: string } };
      tools: { name: string; webPage: string }[];
    };

    expect(catalog.version).toBe('1.0.0');
    expect(catalog.transports.mcpHttp.url).toBe('https://helpmedev.dev/api/v1/mcp');
    expect(catalog.tools).toEqual([
      expect.objectContaining({ name: 'json_format', webPage: 'https://helpmedev.dev/tools/json-formatter' }),
    ]);
  });

  it('writes llms.txt with one line per tool and relative links without a site URL', () => {
    const text = buildLlmsTxt({
      siteName: 'HelpMeDev',
      tagline: 'Everything developers need.',
      guide: '# Guide\n\n## How to use\n- Envelope.',
      agentTools: [tool],
      webTools: [
        {
          id: 'dns-lookup',
          category: 'network',
          processing: 'server',
          name: 'DNS Lookup',
          description: 'Resolves records.',
        },
      ],
    });

    expect(text).toMatch(/^# HelpMeDev\n\n> Everything developers need\./);
    expect(text).toContain('- json_format (local): Pretty-prints JSON. Keeps numbers.');
    expect(text).toContain('- [DNS Lookup](/tools/dns-lookup): Resolves records. (sends input to the server)');
    expect(text).toContain('## How to use');
    expect(text).not.toContain('# Guide');
  });
});
