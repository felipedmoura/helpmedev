<?php

namespace App\Data\Health;

use App\Enums\Health\HealthStatus;

final readonly class HealthReport
{
    /**
     * @param list<DependencyHealth> $dependencies
     */
    public function __construct(
        public HealthStatus $status,
        public array $dependencies,
    ) {}

    /**
     * Down if any critical dependency is not up, degraded if any other one is not up.
     *
     * @param list<DependencyHealth> $dependencies
     */
    public static function fromDependencies(array $dependencies): self
    {
        $status = HealthStatus::Up;

        foreach ($dependencies as $health) {
            if ($health->status->isUp()) {
                continue;
            }
            if ($health->dependency->isCritical()) {
                return new self(HealthStatus::Down, $dependencies);
            }

            $status = HealthStatus::Degraded;
        }

        return new self($status, $dependencies);
    }
}
