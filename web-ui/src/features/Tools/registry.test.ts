import { locales } from '_enums/Locale';
import { toolCategories } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { categoriesInUse, findTool, tools } from '_features/Tools/registry';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }

  return Object.entries(value)
    .flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key))
    .sort();
}

describe('tool registry', () => {
  it('has unique kebab-case ids', () => {
    const ids = tools.map((tool) => tool.id);

    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    });
  });

  it.each(tools.map((tool) => [tool.id, tool] as const))('%s is well-formed', (_id, tool) => {
    expect(toolCategories).toContain(tool.category);
    expect(Object.values(ToolProcessing)).toContain(tool.processing);
    expect(tool.tags.length).toBeGreaterThan(0);
    tool.references?.forEach((reference) => {
      expect(reference.url).toMatch(/^https:\/\//);
    });
  });

  it.each(tools.map((tool) => [tool.id, tool] as const))('%s defines the same keys in every locale', (_id, tool) => {
    const reference = keys(tool.messages.en);

    for (const locale of locales) {
      expect(keys(tool.messages[locale]), locale).toEqual(reference);
    }
  });

  it('finds tools and exposes only populated categories', () => {
    expect(findTool('json-formatter')?.id).toBe('json-formatter');
    expect(findTool('nope')).toBeUndefined();
    categoriesInUse.forEach((category) => {
      expect(tools.some((tool) => tool.category === category)).toBe(true);
    });
  });
});
