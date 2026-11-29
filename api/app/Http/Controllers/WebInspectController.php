<?php

namespace App\Http\Controllers;

use App\Data\Web\InspectData;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Requests\Web\InspectRequest;
use App\Http\Resources\Web\InspectResultResource;
use App\Services\WebInspectService;

final class WebInspectController extends Controller
{
    public function __construct(
        private readonly WebInspectService $service,
    ) {}

    /**
     * POST keeps the inspected URL out of access logs, proxy logs and browser history.
     *
     * @route POST /api/v1/tools/web/inspect
     *
     * @throws NetkitUnavailableException
     */
    public function inspect(InspectRequest $request): InspectResultResource
    {
        return new InspectResultResource($this->service->inspect(
            data: InspectData::fromRequest($request),
        ));
    }
}
