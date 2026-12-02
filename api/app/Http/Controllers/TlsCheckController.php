<?php

namespace App\Http\Controllers;

use App\Data\Tls\CheckData;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Requests\Tls\CheckRequest;
use App\Http\Resources\Tls\CheckResultResource;
use App\Services\TlsCheckService;

final class TlsCheckController extends Controller
{
    public function __construct(
        private readonly TlsCheckService $service,
    ) {}

    /**
     * POST keeps the host out of URLs and access logs.
     *
     * @route POST /api/v1/tools/tls/check
     *
     * @throws NetkitUnavailableException
     */
    public function check(CheckRequest $request): CheckResultResource
    {
        return new CheckResultResource($this->service->check(
            data: CheckData::fromRequest($request),
        ));
    }
}
