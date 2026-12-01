import { BookOpen, Compass, Wrench, type LucideIcon } from 'lucide-react';

/** Mirrors App\Enums\ExternalResource\ResourceSection on the API. */
export enum ResourceSection {
  Resources = 'resources',
  Discover = 'discover',
  Workbench = 'workbench',
}

export const resourceSections = Object.values(ResourceSection);

export const ResourceSectionInfo: Record<ResourceSection, { icon: LucideIcon; path: string }> = {
  [ResourceSection.Resources]: { icon: BookOpen, path: '/resources' },
  [ResourceSection.Discover]: { icon: Compass, path: '/discover' },
  [ResourceSection.Workbench]: { icon: Wrench, path: '/workbench' },
};
