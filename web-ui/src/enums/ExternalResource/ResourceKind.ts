import { ResourceSection } from '_enums/ExternalResource/ResourceSection';

/** Mirrors App\Enums\ExternalResource\ResourceKind on the API. */
export enum ResourceKind {
  Documentation = 'documentation',
  Reference = 'reference',
  Learning = 'learning',
  Tool = 'tool',
  Library = 'library',
  Framework = 'framework',
  Api = 'api',
  Project = 'project',
  Cheatsheet = 'cheatsheet',
  Specification = 'specification',
  Playground = 'playground',
  Cli = 'cli',
}

export const ResourceKindInfo: Record<ResourceKind, { section: ResourceSection }> = {
  [ResourceKind.Documentation]: { section: ResourceSection.Resources },
  [ResourceKind.Reference]: { section: ResourceSection.Resources },
  [ResourceKind.Learning]: { section: ResourceSection.Resources },
  [ResourceKind.Tool]: { section: ResourceSection.Resources },
  [ResourceKind.Library]: { section: ResourceSection.Discover },
  [ResourceKind.Framework]: { section: ResourceSection.Discover },
  [ResourceKind.Api]: { section: ResourceSection.Discover },
  [ResourceKind.Project]: { section: ResourceSection.Discover },
  [ResourceKind.Cheatsheet]: { section: ResourceSection.Workbench },
  [ResourceKind.Specification]: { section: ResourceSection.Workbench },
  [ResourceKind.Playground]: { section: ResourceSection.Workbench },
  [ResourceKind.Cli]: { section: ResourceSection.Workbench },
};

const kindsByValue = new Map<string, ResourceKind>(Object.values(ResourceKind).map((kind) => [kind, kind]));

export function parseResourceKind(value: string | null): ResourceKind | undefined {
  return kindsByValue.get(value ?? '');
}
