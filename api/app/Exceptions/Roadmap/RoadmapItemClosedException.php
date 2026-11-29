<?php

namespace App\Exceptions\Roadmap;

use App\Enums\ErrorCode;
use App\Exceptions\ApiException;
use Symfony\Component\HttpFoundation\Response;

/**
 * The item already shipped, so it no longer takes votes.
 */
final class RoadmapItemClosedException extends ApiException
{
    public function errorCode(): ErrorCode
    {
        return ErrorCode::Conflict;
    }

    public function status(): int
    {
        return Response::HTTP_CONFLICT;
    }
}
