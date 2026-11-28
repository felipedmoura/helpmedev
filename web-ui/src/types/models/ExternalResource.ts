import type { ResourceKind } from '_enums/ExternalResource/ResourceKind';
import type { ResourceSection } from '_enums/ExternalResource/ResourceSection';

export interface ExternalResource {
  slug: string;
  kind: ResourceKind;
  section: ResourceSection;
  name: string;
  url: string;
  /** Localized by Accept-Language, English fallback. */
  description: string;
  tags: string[];
  repository_url: string | null;
  license: string | null;
  featured: boolean;
}

export interface ResourceFacets {
  kinds: { kind: ResourceKind; section: ResourceSection; count: number }[];
  tags: { tag: string; count: number }[];
}
