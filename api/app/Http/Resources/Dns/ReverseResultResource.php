<?php

namespace App\Http\Resources\Dns;

use App\Data\Dns\ReverseResult;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property ReverseResult $resource
 */
final class ReverseResultResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'ip' => $this->resource->ip,
            'status' => $this->resource->status->value,
            'cached' => $this->resource->cached,
            'duration_ms' => $this->resource->durationMs,
            'names' => $this->resource->names,
        ];
    }

    /**
     * @param JsonResponse $response
     */
    public function withResponse(Request $request, $response): void
    {
        $response->headers->set('Cache-Control', 'no-store');
    }
}
