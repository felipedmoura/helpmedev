<?php

namespace App\Services\Mcp\Tools;

use App\Data\Mcp\McpToolDefinition;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Exceptions\Netkit\NetkitUnavailableException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * A network tool exposed over MCP. Implementations reuse the REST endpoint's FormRequest (validation and
 * normalization), Service (use case, cache, audit event) and Resource (output contract), so both interfaces
 * behave identically.
 */
interface McpTool
{
    public function name(): McpToolName;

    public function definition(): McpToolDefinition;

    /**
     * The named limiter shared with the REST endpoint: MCP and page calls count against the same budget.
     */
    public function rateLimit(): RateLimit;

    /**
     * @param array<string, mixed> $arguments Untrusted tool arguments.
     * @return array<string, mixed> Structured content, identical to the REST resource.
     *
     * @throws ValidationException
     * @throws NetkitUnavailableException
     */
    public function call(array $arguments, Request $request): array;
}
