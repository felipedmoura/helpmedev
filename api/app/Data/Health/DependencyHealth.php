<?php

namespace App\Data\Health;

use App\Enums\Health\Dependency;
use App\Enums\Health\HealthStatus;
use Carbon\CarbonImmutable;

final readonly class DependencyHealth
{
    /**
     * @param int|null $latencyMs Probe round-trip time, when measured.
     * @param CarbonImmutable|null $checkedAt Null when the dependency was never probed.
     */
    public function __construct(
        public Dependency $dependency,
        public HealthStatus $status,
        public ?int $latencyMs = null,
        public ?CarbonImmutable $checkedAt = null,
    ) {}

    /**
     * @return array{status: string, latency_ms: int|null, checked_at: string|null}
     */
    public function toCache(): array
    {
        return [
            'status' => $this->status->value,
            'latency_ms' => $this->latencyMs,
            'checked_at' => $this->checkedAt?->toIso8601String(),
        ];
    }

    public static function fromCache(Dependency $dependency, mixed $cached): self
    {
        if (!is_array($cached) || !is_string($cached['status'] ?? null)) {
            return new self($dependency, HealthStatus::Unknown);
        }

        $latency = $cached['latency_ms'] ?? null;
        $checkedAt = $cached['checked_at'] ?? null;

        return new self(
            dependency: $dependency,
            status: HealthStatus::tryFrom($cached['status']) ?? HealthStatus::Unknown,
            latencyMs: is_int($latency) ? $latency : null,
            checkedAt: is_string($checkedAt) ? CarbonImmutable::parse($checkedAt) : null,
        );
    }
}
