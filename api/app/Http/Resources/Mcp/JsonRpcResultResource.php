<?php

namespace App\Http\Resources\Mcp;

use App\Data\Mcp\JsonRpcMessage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * JSON-RPC 2.0 success response. Not wrapped in `data`: MCP clients expect the bare JSON-RPC object.
 *
 * @property array{message: JsonRpcMessage, result: array<string, mixed>} $resource
 */
final class JsonRpcResultResource extends JsonResource
{
    /** @var string|null */
    public static $wrap = null;

    /**
     * @param array<string, mixed> $result
     */
    public static function for(JsonRpcMessage $message, array $result): self
    {
        return new self(['message' => $message, 'result' => $result]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'jsonrpc' => '2.0',
            'id' => $this->resource['message']->id,
            // An empty result must stay a JSON object ({}), never an array ([]).
            'result' => $this->resource['result'] === [] ? (object) [] : $this->resource['result'],
        ];
    }

    /**
     * Tool results contain user input and third-party data; keep them out of every cache.
     *
     * @param JsonResponse $response
     */
    public function withResponse(Request $request, $response): void
    {
        $response->headers->set('Cache-Control', 'no-store');
    }
}
