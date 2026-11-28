import type { ResourceKind } from '_enums/ExternalResource/ResourceKind';
import type { ResourceSection } from '_enums/ExternalResource/ResourceSection';

export interface ResourceSearchReq {
  section: ResourceSection;
  kind?: ResourceKind;
  tag?: string;
  q?: string;
}
