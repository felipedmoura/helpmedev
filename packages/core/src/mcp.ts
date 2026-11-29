/**
 * Model Context Protocol server for HelpMeDev's local tools (ADR 0022), independent of the transport.
 *
 * Dual-era: answers the stateless 2026-07-28 revision (`server/discover`, per-request `_meta`, `resultType`,
 * `ttlMs`/`cacheScope`) and the earlier `initialize` handshake (2025-11-25, 2025-06-18, 2025-03-26), so current and
 * older clients both work. No sessions, no server-initiated requests, no state between messages.
 */
import { agentCatalogVersion, agentGuide, agentToolDescriptors, localAgentTools } from '../../../web-ui/src/features/Agents/catalog';
import { describeTool, type AgentTool } from '../../../web-ui/src/features/Agents/contract';
import { executeAgentTool } from '../../../web-ui/src/features/Agents/execute';
import { agentPrompts } from '../../../web-ui/src/features/Agents/prompts';

export const MCP_PROTOCOL_VERSION = '2026-07-28';
export const MCP_LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'] as const;
export const MCP_SUPPORTED_VERSIONS: readonly string[] = [MCP_PROTOCOL_VERSION, ...MCP_LEGACY_VERSIONS];

const META_VERSION = 'io.modelcontextprotocol/protocolVersion';
const META_SERVER_INFO = 'io.modelcontextprotocol/serverInfo';
/** Lists and documents never change while the process runs, so clients may cache them for a day. */
const TTL_MS = 86_400_000;

export const JsonRpcError = {
  ParseError: -32700,
  InvalidRequest: -32600,
  MethodNotFound: -32601,
  InvalidParams: -32602,
  Internal: -32603,
  UnsupportedProtocolVersion: -32022,
} as const;

type Id = string | number | null;

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: Id;
  result?: Record<string, unknown>;
  error?: { code: number; message: string; data?: unknown };
}

export interface McpServerOptions {
  name?: string;
  version?: string;
  tools?: readonly AgentTool[];
}

interface Resource {
  uri: string;
  name: string;
  title: string;
  description: string;
  mimeType: string;
  read: () => string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export function createMcpServer({ name = 'helpmedev', version = agentCatalogVersion, tools = localAgentTools }: McpServerOptions = {}) {
  const serverInfo = { name, title: 'HelpMeDev', version };
  const instructions = `${agentGuide}\nThis server runs the local tools on this machine; nothing leaves it. Network tools (dns_lookup, web_inspect, cnpj_lookup…) are served by the HelpMeDev HTTP MCP endpoint (POST /api/v1/mcp).`;
  const capabilities = { tools: { listChanged: false }, resources: { listChanged: false }, prompts: { listChanged: false } };
  const resources: readonly Resource[] = [
    { uri: 'helpmedev://guide', name: 'guide', title: 'How to use HelpMeDev tools', description: 'Envelope, error recovery, safety rules and useful tool compositions.', mimeType: 'text/markdown', read: () => agentGuide },
    {
      uri: 'helpmedev://catalog',
      name: 'catalog',
      title: 'Agent tool catalog',
      description: 'Every HelpMeDev agent tool (local and network) with schemas, annotations and examples.',
      mimeType: 'application/json',
      read: () => JSON.stringify({ version: agentCatalogVersion, tools: agentToolDescriptors }, null, 2),
    },
  ];

  const cacheable = { resultType: 'complete', ttlMs: TTL_MS, cacheScope: 'public' } as const;
  const ok = (id: Id, result: Record<string, unknown>): JsonRpcResponse => ({ jsonrpc: '2.0', id, result: { ...result, _meta: { [META_SERVER_INFO]: serverInfo } } });
  const fail = (id: Id, code: number, message: string, data?: unknown): JsonRpcResponse => ({ jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } });

  const toolList = tools.map((tool) => {
    const { name: toolName, title, description, inputSchema, outputSchema, annotations } = describeTool(tool);

    return {
      name: toolName,
      title,
      description,
      inputSchema: { $schema: 'https://json-schema.org/draft/2020-12/schema', ...inputSchema },
      outputSchema,
      annotations: { title, readOnlyHint: annotations.readOnlyHint, destructiveHint: false, idempotentHint: annotations.idempotentHint, openWorldHint: annotations.openWorldHint },
    };
  });

  async function callTool(id: Id, params: Record<string, unknown>): Promise<JsonRpcResponse> {
    const toolName = params.name;

    if (typeof toolName !== 'string' || !tools.some((tool) => tool.name === toolName)) {
      return fail(id, JsonRpcError.InvalidParams, `Unknown tool: ${String(toolName)}`, { available: tools.map((tool) => tool.name) });
    }

    const result = await executeAgentTool(tools, toolName, params.arguments ?? {});

    // Successful data goes in structuredContent (it matches outputSchema) and, for older clients, as JSON text.
    // Failures are tool execution errors (isError) so the model can read the hint and correct itself.
    return result.ok
      ? ok(id, { resultType: 'complete', content: [{ type: 'text', text: JSON.stringify(result.data) }], structuredContent: result.data, isError: false })
      : ok(id, { resultType: 'complete', content: [{ type: 'text', text: JSON.stringify(result.error) }], isError: true });
  }

  function getPrompt(id: Id, params: Record<string, unknown>): JsonRpcResponse {
    const prompt = agentPrompts.find((candidate) => candidate.name === params.name);

    if (!prompt) {
      return fail(id, JsonRpcError.InvalidParams, `Unknown prompt: ${String(params.name)}`, { available: agentPrompts.map((candidate) => candidate.name) });
    }

    const args = isRecord(params.arguments) ? params.arguments : {};
    const values = Object.fromEntries(Object.entries(args).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
    const missing = prompt.arguments.filter((argument) => argument.required && !values[argument.name]).map((argument) => argument.name);

    if (missing.length > 0) {
      return fail(id, JsonRpcError.InvalidParams, `Missing prompt arguments: ${missing.join(', ')}`);
    }

    return ok(id, {
      resultType: 'complete',
      description: prompt.description,
      messages: [{ role: 'user', content: { type: 'text', text: prompt.render(values) } }],
    });
  }

  /** Handles one JSON-RPC message. Resolves to the response, or null for notifications. Never throws. */
  async function handle(message: unknown): Promise<JsonRpcResponse | null> {
    if (!isRecord(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
      return fail(isRecord(message) && (typeof message.id === 'string' || typeof message.id === 'number') ? message.id : null, JsonRpcError.InvalidRequest, 'Expected one JSON-RPC 2.0 request.');
    }

    const isNotification = !('id' in message);
    const id: Id = typeof message.id === 'string' || typeof message.id === 'number' ? message.id : null;
    const params = isRecord(message.params) ? message.params : {};
    const meta = isRecord(params._meta) ? params._meta : {};
    const requested = meta[META_VERSION];

    if (isNotification) {
      return null;
    }
    if (typeof requested === 'string' && !MCP_SUPPORTED_VERSIONS.includes(requested)) {
      return fail(id, JsonRpcError.UnsupportedProtocolVersion, 'Unsupported protocol version.', { supported: MCP_SUPPORTED_VERSIONS, requested });
    }

    try {
      switch (message.method) {
        case 'server/discover':
          return ok(id, { resultType: 'complete', supportedVersions: MCP_SUPPORTED_VERSIONS, capabilities, instructions, ttlMs: TTL_MS, cacheScope: 'public' });
        case 'initialize': {
          const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
          const protocolVersion = (MCP_LEGACY_VERSIONS as readonly string[]).includes(asked) ? asked : MCP_LEGACY_VERSIONS[0];

          return ok(id, { protocolVersion, capabilities, serverInfo, instructions });
        }
        case 'ping':
          return ok(id, {});
        case 'tools/list':
          return ok(id, { ...cacheable, tools: toolList });
        case 'tools/call':
          return await callTool(id, params);
        case 'resources/list':
          return ok(id, { ...cacheable, resources: resources.map(({ read: _read, ...resource }) => resource) });
        case 'resources/templates/list':
          return ok(id, { ...cacheable, resourceTemplates: [] });
        case 'resources/read': {
          const resource = resources.find((candidate) => candidate.uri === params.uri);

          return resource
            ? ok(id, { ...cacheable, contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: resource.read() }] })
            : fail(id, JsonRpcError.InvalidParams, `Resource not found: ${String(params.uri)}`);
        }
        case 'prompts/list':
          return ok(id, { ...cacheable, prompts: agentPrompts.map(({ render: _render, ...prompt }) => prompt) });
        case 'prompts/get':
          return getPrompt(id, params);
        default:
          return fail(id, JsonRpcError.MethodNotFound, `Method not found: ${message.method}`);
      }
    } catch {
      return fail(id, JsonRpcError.Internal, 'Internal error.');
    }
  }

  return { handle, serverInfo, tools: toolList };
}
