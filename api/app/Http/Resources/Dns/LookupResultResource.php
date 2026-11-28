<?php

namespace App\Http\Resources\Dns;

use App\Data\Dns\DnsRecord;
use App\Data\Dns\LookupResult;
use App\Data\Dns\TypeResult;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property LookupResult $resource
 */
final class LookupResultResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'hostname' => $this->resource->hostname,
            'cached' => $this->resource->cached,
            'duration_ms' => $this->resource->durationMs,
            'results' => array_map(static fn (TypeResult $result): array => [
                'type' => $result->type->value,
                'status' => $result->status->value,
                'records' => array_map(static fn (DnsRecord $record): array => [
                    'value' => $record->value,
                    'priority' => $record->priority,
                ], $result->records),
            ], $this->resource->results),
        ];
    }

    /**
     * The response contains user input; keep it out of shared caches.
     *
     * @param JsonResponse $response
     */
    public function withResponse(Request $request, $response): void
    {
        $response->headers->set('Cache-Control', 'no-store');
    }
}
