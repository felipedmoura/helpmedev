import { CheckCircle2, Hammer, Lightbulb, Route, type LucideIcon } from 'lucide-react';

/** Mirrors App\Enums\Roadmap\RoadmapStatus on the API; the order is the column order of the board. */
export enum RoadmapStatus {
  Idea = 'idea',
  Planned = 'planned',
  InProgress = 'in_progress',
  Done = 'done',
}

export const roadmapStatuses = Object.values(RoadmapStatus);

export const RoadmapStatusInfo: Record<RoadmapStatus, { icon: LucideIcon; dot: string; tint: string }> = {
  [RoadmapStatus.Idea]: { icon: Lightbulb, dot: 'bg-line-strong', tint: 'bg-paper-sunken text-ink-muted' },
  [RoadmapStatus.Planned]: { icon: Route, dot: 'bg-warn', tint: 'bg-warn-soft text-warn' },
  [RoadmapStatus.InProgress]: { icon: Hammer, dot: 'bg-accent', tint: 'bg-accent-soft text-accent-ink' },
  [RoadmapStatus.Done]: { icon: CheckCircle2, dot: 'bg-ok', tint: 'bg-ok-soft text-ok' },
};
