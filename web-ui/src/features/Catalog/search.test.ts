import { searchTools } from '_features/Catalog/search';
import { tools } from '_features/Tools/registry';
import type { ToolManifest } from '_features/Tools/types';

const describe_ = (tool: ToolManifest) => ({
  name: tool.messages.pt.name,
  description: tool.messages.pt.description,
  category: tool.category,
});

const ids = (query: string) => searchTools(tools, query, describe_).map((tool) => tool.id);

describe('searchTools', () => {
  it('returns every tool for an empty query', () => {
    expect(ids('  ')).toHaveLength(tools.length);
  });

  it('matches localized names ignoring case and accents', () => {
    expect(ids('CODIFICADOR')).toEqual(expect.arrayContaining(['base64', 'url-encoder', 'jwt-decoder']));
    expect(ids('decodificador jwt')).toEqual(['jwt-decoder']);
    expect(ids('formatador')).toContain('json-formatter');
  });

  it('matches tags, ids and categories', () => {
    expect(ids('rfc9562')).toEqual(['uuid-generator']);
    expect(ids('mx')).toContain('dns-lookup');
    expect(ids('network')).toEqual(expect.arrayContaining(['dns-lookup', 'cidr-calculator']));
  });

  it('requires every term to match', () => {
    expect(ids('json minify')).toEqual(['json-formatter']);
    expect(ids('json uuid')).toEqual([]);
  });
});
