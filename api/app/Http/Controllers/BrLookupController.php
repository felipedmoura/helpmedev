<?php

namespace App\Http\Controllers;

use App\Data\Br\CepData;
use App\Data\Br\CnpjData;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Requests\Br\CepRequest;
use App\Http\Requests\Br\CnpjRequest;
use App\Http\Resources\Br\CepResultResource;
use App\Http\Resources\Br\CnpjResultResource;
use App\Services\BrLookupService;

final class BrLookupController extends Controller
{
    public function __construct(
        private readonly BrLookupService $service,
    ) {}

    /**
     * POST keeps the number out of URLs and access logs.
     *
     * @route POST /api/v1/tools/br/cep
     *
     * @throws NetkitUnavailableException
     */
    public function cep(CepRequest $request): CepResultResource
    {
        return new CepResultResource($this->service->cep(CepData::fromRequest($request)));
    }

    /**
     * @route POST /api/v1/tools/br/cnpj
     *
     * @throws NetkitUnavailableException
     */
    public function cnpj(CnpjRequest $request): CnpjResultResource
    {
        return new CnpjResultResource($this->service->cnpj(CnpjData::fromRequest($request)));
    }
}
