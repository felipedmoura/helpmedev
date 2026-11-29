<?php

namespace App\Http\Resources\Domain;

use App\Data\Domain\RdapResult;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property RdapResult $resource
 */
final class RdapResultResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'outcome' => $this->resource->outcome,
            'domain' => $this->resource->domain,
            'cached' => $this->resource->cached,
            'registrar' => $this->resource->registrar,
            'status' => $this->resource->status,
            'registered_at' => $this->resource->registeredAt,
            'expires_at' => $this->resource->expiresAt,
            'updated_at' => $this->resource->updatedAt,
            'nameservers' => $this->resource->nameservers,
            'dnssec' => $this->resource->dnssec,
            'source' => $this->resource->source,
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
