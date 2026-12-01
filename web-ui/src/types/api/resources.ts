import type { ResourceKind } from '_enums/ExternalResource/ResourceKind';
import type { ResourceSection } from '_enums/ExternalResource/ResourceSection';

export interface ResourceSearchReq {
  /** Omit to search both sections. */
  section?: ResourceSection;
  kind?: ResourceKind;
  tag?: string;
  q?: string;
}
