import type { HealthStatus } from '_enums/Health/HealthStatus';

export interface DependencyHealth {
  name: string;
  status: HealthStatus;
  latency_ms: number | null;
  checked_at: string | null;
}

export interface HealthReport {
  status: HealthStatus;
  dependencies: DependencyHealth[];
}
