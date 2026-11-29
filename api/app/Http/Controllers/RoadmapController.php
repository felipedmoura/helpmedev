<?php

namespace App\Http\Controllers;

use App\Exceptions\Roadmap\RoadmapItemClosedException;
use App\Http\Requests\Roadmap\VoteRequest;
use App\Http\Resources\Roadmap\RoadmapItemResource;
use App\Models\RoadmapItem;
use App\Services\RoadmapService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class RoadmapController extends Controller
{
    public function __construct(
        private readonly RoadmapService $service,
    ) {}

    /**
     * @route GET /api/v1/roadmap
     */
    public function board(): AnonymousResourceCollection
    {
        return RoadmapItemResource::collection($this->service->board());
    }

    /**
     * @route POST /api/v1/roadmap/{slug}/votes
     *
     * @throws RoadmapItemClosedException
     */
    public function vote(RoadmapItem $item, VoteRequest $request): JsonResponse
    {
        return response()->json(['data' => ['votes' => $this->service->vote($item, $request->voter)]]);
    }

    /**
     * @route DELETE /api/v1/roadmap/{slug}/votes
     *
     * @throws RoadmapItemClosedException
     */
    public function unvote(RoadmapItem $item, VoteRequest $request): JsonResponse
    {
        return response()->json(['data' => ['votes' => $this->service->unvote($item, $request->voter)]]);
    }
}
