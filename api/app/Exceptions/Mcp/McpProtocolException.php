<?php

namespace App\Exceptions\Mcp;

use App\Enums\Mcp\JsonRpcError;
use RuntimeException;

/**
 * A request that cannot be answered as MCP. Rendered as a JSON-RPC error by ApiExceptionRenderer, never as the
 * REST error envelope, so MCP clients always receive the format they speak.
 */
final class McpProtocolException extends RuntimeException
{
    /**
     * @param string|int|null $id JSON-RPC id of the request, when it could be read.
     * @param array<string, mixed>|null $data Machine-readable details for the client.
     * @param array<string, string> $headers
     * @param int|null $status HTTP status when it differs from the error's default.
     */
    public function __construct(
        public readonly JsonRpcError $error,
        public readonly string|int|null $id = null,
        public readonly ?array $data = null,
        public readonly array $headers = [],
        private readonly ?int $status = null,
    ) {
        parent::__construct($error->message());
    }

    public function status(): int
    {
        return $this->status ?? $this->error->status();
    }

    /**
     * @return array{jsonrpc: '2.0', id: string|int|null, error: array<string, mixed>}
     */
    public function toArray(): array
    {
        return [
            'jsonrpc' => '2.0',
            'id' => $this->id,
            'error' => [
                'code' => $this->error->value,
                'message' => $this->error->message(),
                ...($this->data === null ? [] : ['data' => $this->data]),
            ],
        ];
    }
}
