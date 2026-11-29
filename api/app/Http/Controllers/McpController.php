<?php

namespace App\Http\Controllers;

use App\Data\Mcp\JsonRpcMessage;
use App\Exceptions\Mcp\McpProtocolException;
use App\Http\Resources\Mcp\JsonRpcResultResource;
use App\Services\Mcp\McpServerService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class McpController extends Controller
{
    public function __construct(
        private readonly McpServerService $service,
    ) {}

    /**
     * MCP Streamable HTTP endpoint (stateless). One JSON-RPC message per POST: requests get a JSON response,
     * notifications get 202 Accepted without a body.
     *
     * @route POST /api/v1/mcp
     *
     * @throws McpProtocolException
     */
    public function handle(Request $request): JsonRpcResultResource|Response
    {
        $message = JsonRpcMessage::fromHttp($request);
        $result = $this->service->handle($message, $request);

        return $result === null
            ? new Response(status: Response::HTTP_ACCEPTED)
            : JsonRpcResultResource::for($message, $result);
    }
}
