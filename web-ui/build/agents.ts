/** Pure builders for the machine-readable agent files written at build time (ADR 0022). Unit-tested directly. */

export interface AgentToolEntry {
  name: string;
  title: string;
  description: string;
  group: string;
  runtime: 'local' | 'server';
  webToolId?: string;
  webPath?: string;
  inputSchema: unknown;
  outputSchema: unknown;
  annotations: Record<string, unknown>;
  examples: readonly { summary: string; input: Record<string, unknown> }[];
}

export interface WebToolEntry {
  id: string;
  category: string;
  processing: string;
  name: string;
  description: string;
}

const absolute = (path: string, siteUrl?: string): string => (siteUrl ? `${siteUrl}${path}` : path);

/** `/agent-tools.json`: the agent catalog with JSON Schemas, plus where each tool can be called. */
export function buildAgentCatalog(tools: readonly AgentToolEntry[], version: string, siteUrl?: string): string {
  return `${JSON.stringify(
    {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      name: 'HelpMeDev agent tools',
      version,
      envelope: {
        success: { ok: true, tool: 'string', data: 'object matching outputSchema' },
        failure: {
          ok: false,
          tool: 'string',
          error: { code: 'string', message: 'string', hint: 'string', details: '[{ path, message }]' },
        },
        errorCodes: [
          'unknown_tool',
          'invalid_input',
          'unprocessable',
          'rate_limited',
          'unavailable',
          'disabled',
          'internal_error',
        ],
      },
      transports: {
        webmcp: {
          page: absolute('/', siteUrl),
          note: 'Registered on every page through document.modelContext when the browser supports WebMCP.',
        },
        mcpStdio: { command: 'npx', args: ['-y', '@helpmedev/core', 'mcp'], runtimes: ['local'] },
        mcpHttp: { url: absolute('/api/v1/mcp', siteUrl), runtimes: ['server'] },
      },
      tools: tools.map((tool) => ({
        name: tool.name,
        title: tool.title,
        description: tool.description,
        group: tool.group,
        runtime: tool.runtime,
        webPage: absolute(tool.webPath ?? `/tools/${tool.webToolId ?? ''}`, siteUrl),
        inputSchema: tool.inputSchema,
        outputSchema: tool.outputSchema,
        annotations: tool.annotations,
        examples: tool.examples,
      })),
    },
    null,
    2,
  )}\n`;
}

/** `/llms.txt` (llmstxt.org): what the site is, how agents connect, every agent tool and every web tool. */
export function buildLlmsTxt(input: {
  siteName: string;
  tagline: string;
  guide: string;
  agentTools: readonly AgentToolEntry[];
  webTools: readonly WebToolEntry[];
  siteUrl?: string;
}): string {
  const { siteName, tagline, guide, agentTools, webTools, siteUrl } = input;
  const oneLine = (value: string): string => value.replace(/\s+/g, ' ').trim();

  return [
    `# ${siteName}`,
    '',
    `> ${tagline} Free, open-source developer tools. Most run entirely in the browser; network tools say so.`,
    '',
    '## Connect',
    '',
    `- [Agent tool catalog (JSON Schemas)](${absolute('/agent-tools.json', siteUrl)}): every tool, its input and output schemas, annotations and examples.`,
    '- MCP over stdio (local tools, offline): `npx -y @helpmedev/core mcp`',
    `- MCP over Streamable HTTP (network tools): POST ${absolute('/api/v1/mcp', siteUrl)}`,
    `- WebMCP: every page of ${absolute('/', siteUrl)} registers the tools through document.modelContext.`,
    `- [For agents](${absolute('/agents', siteUrl)}): the same information for people.`,
    '',
    guide.replace(/^# .*\n+/, '').trim(),
    '',
    '## Agent tools',
    '',
    ...agentTools.map((tool) => `- ${tool.name} (${tool.runtime}): ${oneLine(tool.description)}`),
    '',
    '## Web tools',
    '',
    ...webTools.map(
      (tool) =>
        `- [${tool.name}](${absolute(`/tools/${tool.id}`, siteUrl)}): ${oneLine(tool.description)}${tool.processing === 'server' ? ' (sends input to the server)' : ''}`,
    ),
    '',
  ].join('\n');
}
