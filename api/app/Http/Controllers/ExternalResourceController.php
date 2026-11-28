<?php

namespace App\Http\Controllers;

use App\Data\ExternalResource\SearchData;
use App\Http\Requests\ExternalResource\FacetsRequest;
use App\Http\Requests\ExternalResource\SearchRequest;
use App\Http\Resources\ExternalResource\ExternalResourceResource;
use App\Http\Resources\ExternalResource\FacetsResource;
use App\Services\ExternalResourceService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class ExternalResourceController extends Controller
{
    public function __construct(
        private readonly ExternalResourceService $service,
    ) {}

    /**
     * @route GET /api/v1/resources
     */
    public function search(SearchRequest $request): AnonymousResourceCollection
    {
        return ExternalResourceResource::collection($this->service->search(
            data: SearchData::fromRequest($request),
        ));
    }

    /**
     * @route GET /api/v1/resources/facets
     */
    public function facets(FacetsRequest $request): FacetsResource
    {
        return new FacetsResource($this->service->facets(
            section: $request->section(),
        ));
    }
}
