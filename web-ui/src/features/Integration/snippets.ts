import type { AgentToolDescriptor } from '_features/Agents/contract';

import type { ServerEndpoint } from './endpoints';

export type SnippetLanguage = 'curl' | 'javascript' | 'php' | 'laravel' | 'python';

export const serverLanguages: readonly SnippetLanguage[] = ['curl', 'javascript', 'php', 'laravel', 'python'];

export const languageLabels: Readonly<Record<SnippetLanguage, string>> = {
  curl: 'cURL',
  javascript: 'JavaScript',
  php: 'PHP',
  laravel: 'Laravel',
  python: 'Python',
};

/** Full URL of an endpoint: the site origin, the configured API base (`/api` or absolute) and the version. */
export function endpointUrl(origin: string, apiBase: string, path: string): string {
  const base = /^https?:\/\//.test(apiBase) ? apiBase : `${origin.replace(/\/+$/, '')}/${apiBase.replace(/^\/+/, '')}`;

  return `${base.replace(/\/+$/, '')}/v1${path}`;
}

export const pretty = (value: unknown): string => JSON.stringify(value, null, 2);

/** PHP array literal of a JSON value, indented with four spaces. */
function phpValue(value: unknown, depth = 0): string {
  if (value === null) {
    return 'null';
  }

  if (typeof value === 'string') {
    return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  if (typeof value !== 'object') {
    return 'null';
  }

  const pad = '    '.repeat(depth + 1);
  const close = '    '.repeat(depth);

  if (Array.isArray(value)) {
    return `[${value.map((item) => phpValue(item, depth + 1)).join(', ')}]`;
  }

  const lines = Object.entries(value).map(([key, item]) => `${pad}'${key}' => ${phpValue(item, depth + 1)},`);

  return `[\n${lines.join('\n')}\n${close}]`;
}

/** Python literal of a JSON value (`None`, `True`, `False`). */
function pythonValue(value: unknown, depth = 0): string {
  if (value === null) {
    return 'None';
  }

  if (typeof value === 'boolean') {
    return value ? 'True' : 'False';
  }

  if (typeof value === 'string') {
    return JSON.stringify(value);
  }

  if (typeof value === 'number') {
    return String(value);
  }

  if (typeof value !== 'object') {
    return 'None';
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => pythonValue(item, depth + 1)).join(', ')}]`;
  }

  const pad = '    '.repeat(depth + 1);
  const lines = Object.entries(value).map(
    ([key, item]) => `${pad}${JSON.stringify(key)}: ${pythonValue(item, depth + 1)},`,
  );

  return `{\n${lines.join('\n')}\n${'    '.repeat(depth)}}`;
}

export function serverSnippet(language: SnippetLanguage, endpoint: ServerEndpoint, url: string): string {
  const body = pretty(endpoint.request);

  switch (language) {
    case 'curl':
      return [
        `curl -X POST '${url}' \\`,
        `  -H 'Content-Type: application/json' \\`,
        `  -H 'Accept: application/json' \\`,
        `  -H 'Accept-Language: en' \\`,
        `  -d '${JSON.stringify(endpoint.request)}'`,
      ].join('\n');
    case 'javascript':
      return [
        `const response = await fetch('${url}', {`,
        `  method: 'POST',`,
        `  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },`,
        `  body: JSON.stringify(${body.replaceAll('\n', '\n  ')}),`,
        `});`,
        ``,
        `if (!response.ok) {`,
        `  const error = await response.json(); // { message, code, request_id, errors? }`,
        `  throw new Error(error.message);`,
        `}`,
        ``,
        `const { data } = await response.json();`,
      ].join('\n');
    case 'php':
      return [
        `$response = file_get_contents('${url}', false, stream_context_create(['http' => [`,
        `    'method' => 'POST',`,
        `    'header' => "Content-Type: application/json\\r\\nAccept: application/json",`,
        `    'content' => json_encode(${phpValue(endpoint.request, 1)}),`,
        `    'ignore_errors' => true,`,
        `]]));`,
        ``,
        `$data = json_decode($response, true)['data'] ?? null;`,
      ].join('\n');
    case 'laravel': {
      const { method, args, use } = endpoint.laravel;

      return [
        `use HelpMeDev\\Laravel\\Facades\\HelpMeDev;`,
        ...(use ? [`use ${use};`] : []),
        ``,
        `// .env: HELPMEDEV_API_URL=${url.slice(0, url.length - endpoint.path.length)}`,
        `$result = HelpMeDev::${method}(${args});`,
      ].join('\n');
    }
    case 'python':
      return [
        `import requests`,
        ``,
        `response = requests.post(`,
        `    "${url}",`,
        `    json=${pythonValue(endpoint.request, 1)},`,
        `    headers={"Accept": "application/json"},`,
        `    timeout=15,`,
        `)`,
        `response.raise_for_status()`,
        `data = response.json()["data"]`,
      ].join('\n');
  }
}

export const corePackage = '@helpmedev/core';

export type LocalLanguage = 'cli' | 'node' | 'mcp' | 'laravel';

export const localLabels: Readonly<Record<LocalLanguage, string>> = {
  cli: 'CLI',
  node: 'Node.js',
  mcp: 'MCP',
  laravel: 'Laravel',
};

/** Snippets for a tool that runs locally and has an agent tool: shell, Node, MCP. */
export function localSnippet(
  language: Exclude<LocalLanguage, 'laravel'>,
  tool: AgentToolDescriptor,
  input: unknown,
): string {
  switch (language) {
    case 'cli':
      return `npx -y ${corePackage} call ${tool.name} '${JSON.stringify(input)}'`;
    case 'node':
      return [
        `import { agentTools, executeAgentTool } from '${corePackage}';`,
        ``,
        `const result = await executeAgentTool(agentTools, '${tool.name}', ${pretty(input)});`,
        `// { ok: true, tool: '${tool.name}', data: { … } } or { ok: false, error: { code, message, hint } }`,
      ].join('\n');
    case 'mcp':
      return [
        `claude mcp add helpmedev -- npx -y ${corePackage} mcp`,
        ``,
        `# then ask the agent to call the tool "${tool.name}"`,
      ].join('\n');
  }
}

/** Short type label of a JSON Schema property: `string`, `integer`, `string[]`, `"a" | "b"`. */
export function schemaType(schema: {
  type?: unknown;
  enum?: readonly unknown[];
  items?: { type?: unknown; enum?: readonly unknown[] };
}): string {
  if (schema.enum && schema.enum.length > 0) {
    return schema.enum.map((value) => JSON.stringify(value)).join(' | ');
  }

  const type = Array.isArray(schema.type)
    ? schema.type.join(' | ')
    : typeof schema.type === 'string'
      ? schema.type
      : 'any';

  return type === 'array' && schema.items ? `${schemaType(schema.items)}[]` : type;
}
