/** Connection snippets shown on the Agents page. Pure, so the exact text clients receive is unit-tested. */

export const corePackage = '@helpmedev/core';

/** Absolute URL of the API's MCP endpoint for a given site origin and API base (`/api` or an absolute URL). */
export function remoteMcpUrl(origin: string, apiBase: string): string {
  const base = /^https?:\/\//.test(apiBase) ? apiBase : `${origin.replace(/\/+$/, '')}/${apiBase.replace(/^\/+/, '')}`;

  return `${base.replace(/\/+$/, '')}/v1/mcp`;
}

export function localMcpConfig(): string {
  return JSON.stringify({ mcpServers: { helpmedev: { command: 'npx', args: ['-y', corePackage, 'mcp'] } } }, null, 2);
}

export function remoteMcpConfig(url: string): string {
  return JSON.stringify({ mcpServers: { 'helpmedev-network': { type: 'http', url } } }, null, 2);
}

export function claudeCodeCommands(url: string): string {
  return [
    `claude mcp add helpmedev -- npx -y ${corePackage} mcp`,
    `claude mcp add --transport http helpmedev-network ${url}`,
  ].join('\n');
}
