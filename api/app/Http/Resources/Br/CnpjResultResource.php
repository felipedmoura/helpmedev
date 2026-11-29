<?php

namespace App\Http\Resources\Br;

use App\Data\Br\CnpjActivity;
use App\Data\Br\CnpjPartner;
use App\Data\Br\CnpjResult;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property CnpjResult $resource
 */
final class CnpjResultResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $result = $this->resource;
        $activity = static fn (CnpjActivity $item): array => ['code' => $item->code, 'description' => $item->description];

        return [
            'outcome' => $result->outcome,
            'cnpj' => $result->cnpj,
            'cached' => $result->cached,
            'legal_name' => $result->legalName,
            'trade_name' => $result->tradeName,
            'status' => $result->status,
            'status_date' => $result->statusDate,
            'status_reason' => $result->statusReason,
            'opened_on' => $result->openedOn,
            'branch' => $result->branch,
            'legal_nature' => $result->legalNature,
            'size' => $result->size,
            'share_capital' => $result->shareCapital,
            'main_activity' => $result->mainActivity === null ? null : $activity($result->mainActivity),
            'secondary_activities' => array_map($activity, $result->secondaryActivities),
            'address' => [
                'street' => $result->address->street,
                'number' => $result->address->number,
                'complement' => $result->address->complement,
                'district' => $result->address->district,
                'city' => $result->address->city,
                'state' => $result->address->state,
                'cep' => $result->address->cep,
            ],
            'phone' => $result->phone,
            'email' => $result->email,
            'simples' => $result->simples,
            'mei' => $result->mei,
            'partners' => array_map(static fn (CnpjPartner $partner): array => [
                'name' => $partner->name,
                'role' => $partner->role,
                'since' => $partner->since,
                'age_range' => $partner->ageRange,
            ], $result->partners),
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
