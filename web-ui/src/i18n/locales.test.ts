import { locales } from '_enums/Locale';
import { toolCategories } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { commonResources } from '_i18n';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }

  return Object.entries(value)
    .flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key))
    .sort();
}

describe('common locales', () => {
  it('define the same keys in every locale', () => {
    const reference = keys(commonResources.en);

    for (const locale of locales) {
      expect(keys(commonResources[locale]), locale).toEqual(reference);
    }
  });

  it('translate every category and processing mode', () => {
    const reference = keys(commonResources.en);

    toolCategories.forEach((category) => {
      expect(reference).toContain(`categories.${category}.name`);
    });
    Object.values(ToolProcessing).forEach((mode) => {
      expect(reference).toContain(`processing.${mode}.label`);
    });
  });
});
