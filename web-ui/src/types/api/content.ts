import type { ContentKind } from '_enums/Content/ContentKind';
import type { ContentSort } from '_enums/Content/ContentSort';
import type { ContentTopic } from '_enums/Content/ContentTopic';

export interface ContentSearchReq {
  topic?: ContentTopic[];
  kind?: ContentKind;
  technology?: string;
  q?: string;
  sort?: ContentSort;
  /** A window back from now: `24h`, `7d`. */
  since?: string;
  per_page?: number;
}
