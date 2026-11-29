<?php

namespace App\Data\Mcp;

use App\Enums\Mcp\JsonRpcError;
use App\Enums\Mcp\McpMethod;
use App\Enums\Mcp\McpProtocolVersion;
use App\Exceptions\Mcp\McpProtocolException;
use Illuminate\Http\Request;
use JsonException;

/**
 * One JSON-RPC message received by the MCP endpoint, checked against the Streamable HTTP rules at the boundary:
 * a single request or notification, a supported protocol version and, on 2026-07-28, routing headers that match
 * the body (`MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`).
 */
final readonly class JsonRpcMessage
{
    public const string META_PROTOCOL_VERSION = 'io.modelcontextprotocol/protocolVersion';

    /**
     * @param string|int|null $id Null for notifications.
     * @param array<string, mixed> $params
     */
    public function __construct(
        public string|int|null $id,
        public bool $isNotification,
        public string $method,
        public array $params,
        public McpProtocolVersion $version,
    ) {}

    /**
     * @throws McpProtocolException
     */
    public static function fromHttp(Request $request): self
    {
        try {
            $body = json_decode($request->getContent(), true, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new McpProtocolException(JsonRpcError::ParseError);
        }

        if (!is_array($body) || array_is_list($body) || ($body['jsonrpc'] ?? null) !== '2.0' || !is_string($body['method'] ?? null)) {
            throw new McpProtocolException(JsonRpcError::InvalidRequest, self::idOf($body));
        }

        $id = self::idOf($body);
        $params = is_array($body['params'] ?? null) && !array_is_list($body['params']) ? $body['params'] : [];
        $version = self::version($request, $params, $id);

        if ($version->requiresRoutingHeaders()) {
            self::assertHeader($request, 'Mcp-Method', $body['method'], $id);

            if (McpMethod::tryFrom($body['method'])?->hasName() === true) {
                self::assertHeader($request, 'Mcp-Name', is_string($params['name'] ?? null) ? $params['name'] : '', $id);
            }
        }

        return new self(
            id: $id,
            isNotification: !array_key_exists('id', $body),
            method: $body['method'],
            params: $params,
            version: $version,
        );
    }

    public function knownMethod(): ?McpMethod
    {
        return McpMethod::tryFrom($this->method);
    }

    /**
     * @param array<string, mixed> $params
     *
     * @throws McpProtocolException
     */
    private static function version(Request $request, array $params, string|int|null $id): McpProtocolVersion
    {
        $header = $request->header('MCP-Protocol-Version');
        $meta = is_array($params['_meta'] ?? null) ? $params['_meta'] : [];
        $declared = $meta[self::META_PROTOCOL_VERSION] ?? null;

        // A modern request names its version in _meta, and the header must say the same.
        if ($declared !== null && $declared !== $header) {
            throw new McpProtocolException(JsonRpcError::HeaderMismatch, $id, ['header' => 'MCP-Protocol-Version']);
        }

        // Past the check above, the declared version (if any) equals the header.
        if ($header === null) {
            return McpProtocolVersion::latestLegacy();
        }

        return McpProtocolVersion::tryFrom($header)
            ?? throw new McpProtocolException(JsonRpcError::UnsupportedProtocolVersion, $id, [
                'supported' => McpProtocolVersion::values(),
                'requested' => $header,
            ]);
    }

    /**
     * @throws McpProtocolException
     */
    private static function assertHeader(Request $request, string $header, string $expected, string|int|null $id): void
    {
        if ($request->header($header) !== $expected) {
            throw new McpProtocolException(JsonRpcError::HeaderMismatch, $id, ['header' => $header]);
        }
    }

    private static function idOf(mixed $body): string|int|null
    {
        $id = is_array($body) ? ($body['id'] ?? null) : null;

        return is_string($id) || is_int($id) ? $id : null;
    }
}
