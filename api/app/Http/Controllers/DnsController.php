<?php

namespace App\Http\Controllers;

use App\Data\Dns\LookupData;
use App\Data\Dns\ReverseData;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Requests\Dns\LookupRequest;
use App\Http\Requests\Dns\ReverseRequest;
use App\Http\Resources\Dns\LookupResultResource;
use App\Http\Resources\Dns\ReverseResultResource;
use App\Services\DnsLookupService;
use App\Services\DnsReverseService;

final class DnsController extends Controller
{
    public function __construct(
        private readonly DnsLookupService $service,
        private readonly DnsReverseService $reverseService,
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

    /**
     * @route POST /api/v1/tools/dns/reverse
     *
     * @throws NetkitUnavailableException
     */
    public function reverse(ReverseRequest $request): ReverseResultResource
    {
        return new ReverseResultResource($this->reverseService->reverse(
            data: ReverseData::fromRequest($request),
        ));
    }
}
