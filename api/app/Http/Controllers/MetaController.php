<?php

namespace App\Http\Controllers;

use App\Http\Resources\Health\HealthResource;
use App\Http\Resources\Meta\ApiInfoResource;
use App\Services\HealthService;
use App\Services\MetaService;

final class MetaController extends Controller
{
    public function __construct(
        private readonly MetaService $service,
        private readonly HealthService $healthService,
    ) {}

    /**
     * @route GET /api/v1
     */
    public function show(): ApiInfoResource
    {
        return new ApiInfoResource($this->service->info());
    }

    /**
     * Readiness. Liveness is the framework route `GET /up`.
     *
     * @route GET /api/v1/health
     */
    public function health(): HealthResource
    {
        return new HealthResource($this->healthService->report());
    }
}
