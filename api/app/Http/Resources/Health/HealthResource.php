<?php

namespace App\Http\Resources\Health;

use App\Data\Health\DependencyHealth;
use App\Data\Health\HealthReport;
use App\Enums\Health\HealthStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Symfony\Component\HttpFoundation\Response;

/**
 * @property HealthReport $resource
 */
final class HealthResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'status' => $this->resource->status->value,
            'dependencies' => array_map(static fn (DependencyHealth $health): array => [
                'name' => $health->dependency->value,
                'status' => $health->status->value,
                'latency_ms' => $health->latencyMs,
                'checked_at' => $health->checkedAt?->toIso8601String(),
            ], $this->resource->dependencies),
        ];
    }

    /**
     * 503 when a critical dependency is down, so load balancers can act on it.
     *
     * @param JsonResponse $response
     */
    public function withResponse(Request $request, $response): void
    {
        $response->headers->set('Cache-Control', 'no-store');

        if ($this->resource->status === HealthStatus::Down) {
            $response->setStatusCode(Response::HTTP_SERVICE_UNAVAILABLE);
        }
    }
}
