import {
  ArrowLeftRight,
  BadgeCheck,
  Binary,
  Bot,
  Braces,
  Calculator,
  CalendarDays,
  Network,
  Shapes,
  ShieldCheck,
  Sparkles,
  Type,
  type LucideIcon,
} from 'lucide-react';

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
  Validators = 'validators',
  Math = 'math',
  Geometry = 'geometry',
  DateTime = 'datetime',
  Ai = 'ai',
}

export const ToolCategoryInfo: Record<ToolCategory, { order: number; icon: LucideIcon }> = {
  [ToolCategory.Formatters]: { order: 1, icon: Braces },
  [ToolCategory.Encoders]: { order: 2, icon: Binary },
  [ToolCategory.Generators]: { order: 3, icon: Sparkles },
  [ToolCategory.Converters]: { order: 4, icon: ArrowLeftRight },
  [ToolCategory.Text]: { order: 5, icon: Type },
  [ToolCategory.Security]: { order: 6, icon: ShieldCheck },
  [ToolCategory.Validators]: { order: 7, icon: BadgeCheck },
  [ToolCategory.Math]: { order: 8, icon: Calculator },
  [ToolCategory.Geometry]: { order: 9, icon: Shapes },
  [ToolCategory.DateTime]: { order: 10, icon: CalendarDays },
  [ToolCategory.Network]: { order: 11, icon: Network },
  [ToolCategory.Ai]: { order: 12, icon: Bot },
};

/** Sidebar sections that group related categories. */
export enum ToolCategoryGroup {
  Developer = 'developer',
  TestData = 'testData',
  TextAndNumbers = 'textAndNumbers',
}

export const ToolCategoryGroups: Record<ToolCategoryGroup, readonly ToolCategory[]> = {
  [ToolCategoryGroup.Developer]: [
    ToolCategory.Formatters,
    ToolCategory.Encoders,
    ToolCategory.Converters,
    ToolCategory.Security,
    ToolCategory.Network,
    ToolCategory.Ai,
  ],
  [ToolCategoryGroup.TestData]: [ToolCategory.Generators, ToolCategory.Validators],
  [ToolCategoryGroup.TextAndNumbers]: [
    ToolCategory.Text,
    ToolCategory.Math,
    ToolCategory.Geometry,
    ToolCategory.DateTime,
  ],
};

export const toolCategoryGroups = Object.values(ToolCategoryGroup);

export const toolCategories = Object.values(ToolCategory).sort(
  (a, b) => ToolCategoryInfo[a].order - ToolCategoryInfo[b].order,
);

export function isToolCategory(value: string | undefined): value is ToolCategory {
  return value !== undefined && (toolCategories as readonly string[]).includes(value);
}
