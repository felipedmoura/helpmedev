<?php

namespace App\Exceptions\Netkit;

use App\Enums\ErrorCode;
use App\Exceptions\ApiException;
use Symfony\Component\HttpFoundation\Response;

/**
 * The netkit service could not be reached, timed out or answered outside its contract.
 */
final class NetkitUnavailableException extends ApiException
{
    public function errorCode(): ErrorCode
    {
        return ErrorCode::ServiceUnavailable;
    }

    public function status(): int
    {
        return Response::HTTP_SERVICE_UNAVAILABLE;
    }
}
