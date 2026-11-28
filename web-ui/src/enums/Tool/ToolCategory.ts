import { ArrowLeftRight, Binary, Braces, Network, ShieldCheck, Sparkles, Type, type LucideIcon } from 'lucide-react';

/**
 * Catalog sections. Add a category only together with its first tool, and add
 * `categories.<value>` translations in every locale file.
 */
export enum ToolCategory {
  Formatters = 'formatters',
  Encoders = 'encoders',
  Generators = 'generators',
  Converters = 'converters',
  Text = 'text',
  Security = 'security',
  Network = 'network',
}

export const ToolCategoryInfo: Record<ToolCategory, { order: number; icon: LucideIcon }> = {
  [ToolCategory.Formatters]: { order: 1, icon: Braces },
  [ToolCategory.Encoders]: { order: 2, icon: Binary },
  [ToolCategory.Generators]: { order: 3, icon: Sparkles },
  [ToolCategory.Converters]: { order: 4, icon: ArrowLeftRight },
  [ToolCategory.Text]: { order: 5, icon: Type },
  [ToolCategory.Security]: { order: 6, icon: ShieldCheck },
  [ToolCategory.Network]: { order: 7, icon: Network },
};

export const toolCategories = Object.values(ToolCategory).sort(
  (a, b) => ToolCategoryInfo[a].order - ToolCategoryInfo[b].order,
);

export function isToolCategory(value: string | undefined): value is ToolCategory {
  return value !== undefined && (toolCategories as readonly string[]).includes(value);
}
