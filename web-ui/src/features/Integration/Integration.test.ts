import { locales } from '_enums/Locale';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { routes } from '_api/routes';
import { tools } from '_features/Tools/registry';

import { serverEndpoints } from './endpoints';
import { integrationResources } from './index';
import { laravelSnippets } from './laravel';
import {
  endpointUrl,
  languageLabels,
  localSnippet,
  schemaType,
  serverLanguages,
  serverSnippet,
  type SnippetLanguage,
} from './snippets';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }

  return Object.entries(value)
    .flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key))
    .sort();
}

const flatRoutes: string[] = [
  routes.tools.dns.lookup,
  routes.tools.dns.reverse,
  routes.tools.domain.rdap,
  routes.tools.br.cep,
  routes.tools.br.cnpj,
  routes.tools.web.inspect,
  routes.tools.web.files,
  routes.tools.tls.check,
].map((route) => `/${route.slice(1).join('/')}`);

describe('server endpoints', () => {
  it('cover every tool that sends input to the API', () => {
    const serverTools = tools.filter((tool) => tool.processing === ToolProcessing.Server).map((tool) => tool.id);

    expect(Object.keys(serverEndpoints).sort()).toEqual([...serverTools].sort());
  });

  it('use the routes the web UI calls', () => {
    const paths = new Set(Object.values(serverEndpoints).map((endpoint) => endpoint.path));

    expect([...paths].sort()).toEqual([...flatRoutes].sort());
  });

  it('send examples whose fields are the documented payload', () => {
    for (const endpoint of Object.values(serverEndpoints)) {
      const required = endpoint.fields.filter((field) => field.required).map((field) => field.name);

      expect(Object.keys(endpoint.request).sort(), endpoint.id).toEqual(endpoint.fields.map((f) => f.name).sort());
      required.forEach((name) => {
        expect(endpoint.request, `${endpoint.id}.${name}`).toHaveProperty(name);
      });
    }
  });
});

describe('integration translations', () => {
  it('define the same keys in every locale', () => {
    const reference = keys(integrationResources.en);

    for (const locale of locales) {
      expect(keys(integrationResources[locale]), locale).toEqual(reference);
    }
  });

  it('describe every endpoint and each of its fields', () => {
    for (const endpoint of Object.values(serverEndpoints)) {
      for (const locale of locales) {
        const texts =
          integrationResources[locale].endpoints[endpoint.id as keyof typeof integrationResources.en.endpoints];

        expect(texts.summary, `${locale} ${endpoint.id}`).toBeTruthy();
        endpoint.fields.forEach((field) => {
          expect(
            (texts.fields as Record<string, string>)[field.name],
            `${locale} ${endpoint.id}.${field.name}`,
          ).toBeTruthy();
        });
      }
    }
  });
});

describe('Laravel snippets', () => {
  it('belong to tools that exist', () => {
    const ids = new Set(tools.map((tool) => tool.id));

    Object.keys(laravelSnippets).forEach((id) => {
      expect(ids.has(id), id).toBe(true);
    });
  });
});

describe('snippets', () => {
  const endpoint = serverEndpoints['dns-lookup']!;
  const url = endpointUrl('https://tools.example', '/api', endpoint.path);

  it('build the endpoint URL from the origin and the API base', () => {
    expect(url).toBe('https://tools.example/api/v1/tools/dns/lookup');
    expect(endpointUrl('https://tools.example/', 'https://api.example/', '/tools/br/cep')).toBe(
      'https://api.example/v1/tools/br/cep',
    );
  });

  it.each(serverLanguages)('%s names the route and carries the payload', (language: SnippetLanguage) => {
    const code = serverSnippet(language, endpoint, url);

    expect(languageLabels[language]).toBeTruthy();
    expect(code).toContain(language === 'laravel' ? 'dnsLookup' : url);
    expect(code).toContain('example.com');
  });

  it('writes Python and PHP literals, not JSON', () => {
    const cnpj = serverSnippet('python', serverEndpoints['cnpj-lookup']!, 'https://x/v1/tools/br/cnpj');

    expect(serverSnippet('python', endpoint, url)).toContain('"types": ["MX", "TXT"]');
    expect(serverSnippet('php', endpoint, url)).toContain("'types' => ['MX', 'TXT']");
    expect(cnpj).toContain('"cnpj": "00.000.000/0001-91"');
  });

  it('describe agent tool calls', () => {
    const tool = { name: 'json_format' } as Parameters<typeof localSnippet>[1];

    expect(localSnippet('cli', tool, { json: '{}' })).toBe(`npx -y @helpmedev/core call json_format '{"json":"{}"}'`);
    expect(localSnippet('node', tool, { json: '{}' })).toContain("executeAgentTool(agentTools, 'json_format'");
    expect(localSnippet('mcp', tool, {})).toContain('claude mcp add helpmedev');
  });

  it('summarize schema types', () => {
    expect(schemaType({ type: 'string' })).toBe('string');
    expect(schemaType({ type: 'array', items: { type: 'string', enum: ['A', 'MX'] } })).toBe('"A" | "MX"[]');
    expect(schemaType({ type: 'integer' })).toBe('integer');
  });
});
