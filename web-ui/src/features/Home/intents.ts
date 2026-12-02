import type { ComponentType, SVGProps } from 'react';

import { ToolCategoryGroup } from '_enums/Tool/ToolCategory';
import { AiArt, DirectoryArt, DiscoverArt, LearnArt, ReferenceArt, ToolsArt } from '_features/Home/art';
import { toolGroupPath, toolsPath } from '_hooks/app/links';

export enum Intent {
  Tools = 'tools',
  Learn = 'learn',
  Discover = 'discover',
  Reference = 'reference',
  Directory = 'directory',
  Ai = 'ai',
}

export interface IntentLink {
  to: string;
  /** Translation key of the shortcut label. */
  label: string;
}

export interface IntentInfo {
  id: Intent;
  to: string;
  art: ComponentType<SVGProps<SVGSVGElement>>;
  /** Second step of the funnel: shortcuts shown inside the card, so a visitor can go one level deeper in one click. */
  links: readonly IntentLink[];
}

/** What a visitor can come to do. Order is the order of the funnel on the home page. */
export const intents: readonly IntentInfo[] = [
  {
    id: Intent.Tools,
    to: toolsPath,
    art: ToolsArt,
    links: [
      { to: toolGroupPath(ToolCategoryGroup.Developer), label: 'nav.groups.developer' },
      { to: toolGroupPath(ToolCategoryGroup.TestData), label: 'nav.groups.testData' },
      { to: toolGroupPath(ToolCategoryGroup.TextAndNumbers), label: 'nav.groups.textAndNumbers' },
    ],
  },
  { id: Intent.Learn, to: '/learn', art: LearnArt, links: [] },
  { id: Intent.Discover, to: '/discover', art: DiscoverArt, links: [] },
  { id: Intent.Reference, to: '/workbench', art: ReferenceArt, links: [] },
  { id: Intent.Directory, to: '/resources', art: DirectoryArt, links: [] },
  {
    id: Intent.Ai,
    to: '/assistant',
    art: AiArt,
    links: [
      { to: '/agents', label: 'agents.name' },
      { to: '/benchmark', label: 'benchmark.name' },
    ],
  },
];
