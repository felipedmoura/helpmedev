import { Binary, Braces, Network, Sparkles, type LucideIcon } from 'lucide-react';

/**
 * Catalog sections. Add a category only together with its first tool, and add
 * `categories.<value>` translations in every locale file.
 */
export enum ToolCategory {
  Formatters = 'formatters',
  Encoders = 'encoders',
  Generators = 'generators',
  Network = 'network',
}

export const ToolCategoryInfo: Record<ToolCategory, { order: number; icon: LucideIcon }> = {
  [ToolCategory.Formatters]: { order: 1, icon: Braces },
  [ToolCategory.Encoders]: { order: 2, icon: Binary },
  [ToolCategory.Generators]: { order: 3, icon: Sparkles },
  [ToolCategory.Network]: { order: 4, icon: Network },
};

export const toolCategories = Object.values(ToolCategory).sort(
  (a, b) => ToolCategoryInfo[a].order - ToolCategoryInfo[b].order,
);

export function isToolCategory(value: string | undefined): value is ToolCategory {
  return value !== undefined && (toolCategories as readonly string[]).includes(value);
}
