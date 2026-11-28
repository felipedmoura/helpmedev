import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

import type { Locale } from '_enums/Locale';
import type { ToolCategory } from '_enums/Tool/ToolCategory';
import type { ToolProcessing } from '_enums/Tool/ToolProcessing';

/** Every tool bundle must at least provide these keys. */
export interface ToolMessages {
  name: string;
  description: string;
}

export interface ToolReference {
  /** Language-neutral label, e.g. "RFC 8259". */
  label: string;
  url: string;
}

/**
 * Declarative description of a tool. The registry is the single place that
 * lists manifests; routes, navigation, search and translations derive from it.
 */
export interface ToolManifest<Messages extends ToolMessages = ToolMessages> {
  /** Unique kebab-case id. Used in the URL (/tools/:id) and as i18n namespace. */
  id: string;
  category: ToolCategory;
  icon: LucideIcon;
  /** Extra search keywords, language-neutral (e.g. "pretty print", "rfc4122"). */
  tags: readonly string[];
  processing: ToolProcessing;
  /** Lazily loaded UI, so each tool ships in its own chunk. */
  component: LazyExoticComponent<ComponentType>;
  /** Translations, typed against the English bundle. */
  messages: Record<Locale, Messages>;
  references?: readonly ToolReference[];
}

/** Identity helper that infers and checks the messages type of a manifest. */
export function defineTool<Messages extends ToolMessages>(manifest: ToolManifest<Messages>): ToolManifest<Messages> {
  return manifest;
}

export function toolNamespace(id: string): string {
  return `tools/${id}`;
}
