<?php

namespace App\Http\Controllers;

use App\Data\Content\SearchData;
use App\Http\Requests\Content\SearchRequest;
use App\Http\Resources\Content\ContentItemResource;
use App\Http\Resources\Content\SourceResource;
use App\Http\Resources\Content\TopicsResource;
use App\Services\Content\ContentService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class ContentController extends Controller
{
    public function __construct(
        private readonly ContentService $service,
    ) {}

    /**
     * @route GET /api/v1/content
     */
    public function search(SearchRequest $request): AnonymousResourceCollection
    {
        return ContentItemResource::collection($this->service->search(
            data: SearchData::fromRequest($request),
        ));
    }

    /**
     * @route GET /api/v1/content/topics
     */
    public function topics(): TopicsResource
    {
        return new TopicsResource($this->service->topics());
    }

    /**
     * @route GET /api/v1/content/sources
     */
    public function sources(): AnonymousResourceCollection
    {
        return SourceResource::collection($this->service->sources());
    }
}
