import { rankTools, searchTools } from '_features/Catalog/search';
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

  it('keeps the strict set when every term matches', () => {
    expect(ids('json minify')).toEqual(['json-formatter']);
    expect(ids('decodificador jwt')).toEqual(['jwt-decoder']);
  });

  it('orders the strict set by relevance without changing it', () => {
    const results = ids('cpf');

    expect(results).toEqual(expect.arrayContaining(['cpf-validator', 'cpf-generator']));
    expect(results.indexOf('cpf-validator')).toBeLessThan(results.indexOf('document-mask'));
  });

  it('relaxes to relevance ranking when nothing matches every term', () => {
    expect(ids('json uuid')).toEqual(expect.arrayContaining(['json-formatter', 'uuid-generator']));
    expect(ids('turn a long docker run command into a compose file')[0]).toBe('docker-compose-converter');
    expect(ids('quantos dias úteis entre duas datas')).toEqual(expect.arrayContaining(['business-days']));
  });

  it('matches by prefix while typing and returns nothing for gibberish', () => {
    expect(rankTools(tools, 'formatt', describe_).map((tool) => tool.id)).toEqual(
      expect.arrayContaining(['json-formatter', 'xml-formatter']),
    );
    expect(ids('zzzxq')).toEqual([]);
    expect(ids('qwertyuiop asdfgh')).toEqual([]);
  });
});
