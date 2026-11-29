<?php

namespace App\Exceptions;

use App\Enums\ErrorCode;
use App\Enums\Mcp\JsonRpcError;
use App\Exceptions\Mcp\McpProtocolException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Exceptions\PostTooLargeException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Throwable;

/**
 * Renders every API error with the same envelope:
 * `{ "message": string, "code": ErrorCode, "errors"?: object, "request_id": string|null }`.
 *
 * Internal details (exception class, message, trace) never reach the client;
 * they are logged by the framework reporter together with the request id.
 */
final class ApiExceptionRenderer
{
    public function __invoke(Throwable $e, Request $request): ?JsonResponse
    {
        if (!$request->is('api/*')) {
            return null;
        }

        if ($e instanceof McpProtocolException) {
            return new JsonResponse($e->toArray(), $e->status(), $e->headers);
        }

        // The MCP endpoint answers in JSON-RPC even when the framework rejects the request.
        if ($request->routeIs('mcp') && $e instanceof ThrottleRequestsException) {
            /** @var array<string, string> $headers */
            $headers = $e->getHeaders();
            $error = new McpProtocolException(JsonRpcError::RateLimited, headers: $headers);

            return new JsonResponse($error->toArray(), $error->status(), $error->headers);
        }

        return match (true) {
            $e instanceof ValidationException => $this->respond(ErrorCode::ValidationFailed, $e->status, errors: $e->errors()),
            $e instanceof ApiException => $this->respond($e->errorCode(), $e->status()),
            $e instanceof ThrottleRequestsException => $this->respond(ErrorCode::RateLimited, $e->getStatusCode(), $e->getHeaders()),
            $e instanceof PostTooLargeException => $this->respond(ErrorCode::PayloadTooLarge, Response::HTTP_REQUEST_ENTITY_TOO_LARGE),
            $e instanceof ModelNotFoundException,
            $e instanceof NotFoundHttpException => $this->respond(ErrorCode::NotFound, Response::HTTP_NOT_FOUND),
            $e instanceof MethodNotAllowedHttpException => $this->respond(ErrorCode::MethodNotAllowed, $e->getStatusCode(), $e->getHeaders()),
            $e instanceof HttpExceptionInterface => $this->respond(ErrorCode::HttpError, $e->getStatusCode(), $e->getHeaders()),
            default => $this->respond(ErrorCode::InternalError, Response::HTTP_INTERNAL_SERVER_ERROR),
        };
    }

    /**
     * @param array<string, string|list<string>|null> $headers
     * @param array<string, list<string>>|null $errors
     */
    private function respond(ErrorCode $code, int $status, array $headers = [], ?array $errors = null): JsonResponse
    {
        $body = [
            'message' => $code->message(),
            'code' => $code->value,
            'request_id' => Context::get('request_id'),
        ];

        if ($errors !== null) {
            $body['errors'] = $errors;
        }

        return new JsonResponse($body, $status, $headers);
    }
}
