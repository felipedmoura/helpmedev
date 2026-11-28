import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

import type { Locale } from '_enums/Locale';
import { locales } from '_enums/Locale';
import type { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { kitMessages, type KitMessages } from '_features/Tools/Kit/messages';
import { defineTool, type ToolManifest, type ToolReference } from '_features/Tools/types';

export interface KitToolInput<Extra extends Record<string, string>> {
  id: string;
  category: ToolCategory;
  icon: LucideIcon;
  tags: readonly string[];
  name: Record<Locale, string>;
  description: Record<Locale, string>;
  /** Tool-specific strings (option labels, result labels…), in every locale. */
  extra?: Record<Locale, Extra>;
  component: LazyExoticComponent<ComponentType>;
  references?: readonly ToolReference[];
}

type KitBundle<Extra> = KitMessages & { name: string; description: string } & Extra;

/**
 * Builds a client-side tool manifest from compact data. Translations live next to the definition (see
 * ADR 0012) and are merged with the shared kit strings, so every locale stays type-checked against English.
 */
export function defineKitTool<Extra extends Record<string, string> = Record<string, string>>(
  input: KitToolInput<Extra>,
): ToolManifest<KitBundle<Extra>> {
  const messages = Object.fromEntries(
    locales.map((locale) => [
      locale,
      {
        ...kitMessages[locale],
        ...input.extra?.[locale],
        name: input.name[locale],
        description: input.description[locale],
      },
    ]),
  ) as Record<Locale, KitBundle<Extra>>;

  return defineTool({
    id: input.id,
    category: input.category,
    icon: input.icon,
    tags: input.tags,
    processing: ToolProcessing.Client,
    component: input.component,
    messages,
    references: input.references,
  });
}

/** Lazily loads one named component of a domain module, so a tool page only downloads its domain's chunk. */
export function lazyNamed<Module extends Record<string, ComponentType>, Name extends keyof Module>(
  importer: () => Promise<Module>,
  name: Name,
): LazyExoticComponent<Module[Name]> {
  return lazy(async () => ({ default: (await importer())[name] }));
}
