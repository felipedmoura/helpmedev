import type { i18n as I18n } from 'i18next';

import { locales } from '_enums/Locale';
import type { ToolCategory } from '_enums/Tool/ToolCategory';
import { toolCategories } from '_enums/Tool/ToolCategory';
import { base64Codec } from '_features/Tools/Base64Codec/manifest';
import { dnsLookup } from '_features/Tools/DnsLookup/manifest';
import { jsonFormatter } from '_features/Tools/JsonFormatter/manifest';
import { toolNamespace, type ToolManifest } from '_features/Tools/types';
import { uuidGenerator } from '_features/Tools/UuidGenerator/manifest';

/**
 * Registered tools, in display order within their category.
 * To add a tool: create its folder with a manifest and add it here.
 */
export const tools: readonly ToolManifest[] = [jsonFormatter, base64Codec, uuidGenerator, dnsLookup];

export function findTool(id: string | undefined): ToolManifest | undefined {
  return tools.find((tool) => tool.id === id);
}

export function toolsInCategory(category: ToolCategory): ToolManifest[] {
  return tools.filter((tool) => tool.category === category);
}

/** Categories that currently have at least one tool, in display order. */
export const categoriesInUse: ToolCategory[] = toolCategories.filter(
  (category) => toolsInCategory(category).length > 0,
);

export function registerToolTranslations(i18n: I18n): void {
  for (const tool of tools) {
    for (const locale of locales) {
      i18n.addResourceBundle(locale, toolNamespace(tool.id), tool.messages[locale], true, true);
    }
  }
}
