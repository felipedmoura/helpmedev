<?php

namespace App\Http\Controllers;

use App\Data\Domain\RdapData;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Requests\Domain\RdapRequest;
use App\Http\Resources\Domain\RdapResultResource;
use App\Services\DomainRdapService;

final class DomainRdapController extends Controller
{
    public function __construct(
        private readonly DomainRdapService $service,
    ) {}

    /**
     * POST keeps the domain out of URLs and access logs.
     *
     * @route POST /api/v1/tools/domain/rdap
     *
     * @throws NetkitUnavailableException
     */
    public function lookup(RdapRequest $request): RdapResultResource
    {
        return new RdapResultResource($this->service->lookup(RdapData::fromRequest($request)));
    }
}
