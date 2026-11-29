import type { RoadmapStatus } from '_enums/RoadmapStatus';

export interface RoadmapItem {
  slug: string;
  status: RoadmapStatus;
  /** Localized by Accept-Language, English fallback. */
  title: string;
  summary: string;
  tags: string[];
  issue_url: string | null;
  /** ISO date (YYYY-MM-DD) of the release; only for shipped items. */
  shipped_on: string | null;
  votes: number;
  votable: boolean;
}
