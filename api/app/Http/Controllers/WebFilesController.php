<?php

namespace App\Http\Controllers;

use App\Data\Web\FilesData;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Requests\Web\FilesRequest;
use App\Http\Resources\Web\FilesResultResource;
use App\Services\SiteFilesService;

final class WebFilesController extends Controller
{
    public function __construct(
        private readonly SiteFilesService $service,
    ) {}

    /**
     * POST keeps the URL out of access logs, proxy logs and browser history.
     *
     * @route POST /api/v1/tools/web/files
     *
     * @throws NetkitUnavailableException
     */
    public function files(FilesRequest $request): FilesResultResource
    {
        return new FilesResultResource($this->service->read(
            data: FilesData::fromRequest($request),
        ));
    }
}
