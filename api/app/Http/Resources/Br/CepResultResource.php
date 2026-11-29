<?php

namespace App\Http\Resources\Br;

use App\Data\Br\CepResult;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property CepResult $resource
 */
final class CepResultResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'outcome' => $this->resource->outcome,
            'cep' => $this->resource->cep,
            'cached' => $this->resource->cached,
            'state' => $this->resource->state,
            'city' => $this->resource->city,
            'neighborhood' => $this->resource->neighborhood,
            'street' => $this->resource->street,
            'ibge_city' => $this->resource->ibgeCity,
            'latitude' => $this->resource->latitude,
            'longitude' => $this->resource->longitude,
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
