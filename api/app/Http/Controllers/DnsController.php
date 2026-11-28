<?php

namespace App\Http\Controllers;

use App\Data\Dns\LookupData;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Requests\Dns\LookupRequest;
use App\Http\Resources\Dns\LookupResultResource;
use App\Services\DnsLookupService;

final class DnsController extends Controller
{
    public function __construct(
        private readonly DnsLookupService $service,
    ) {}

    /**
     * POST keeps the queried hostname out of URLs, proxy logs and browser history.
     *
     * @route POST /api/v1/tools/dns/lookup
     *
     * @throws NetkitUnavailableException
     */
    public function lookup(LookupRequest $request): LookupResultResource
    {
        return new LookupResultResource($this->service->lookup(
            data: LookupData::fromRequest($request),
        ));
    }
}
