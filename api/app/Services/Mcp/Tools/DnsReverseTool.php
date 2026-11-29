<?php

namespace App\Services\Mcp\Tools;

use App\Data\Dns\ReverseData;
use App\Data\Mcp\McpToolDefinition;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Requests\Dns\ReverseRequest;
use App\Http\Resources\Dns\ReverseResultResource;
use App\Services\DnsReverseService;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;

final class DnsReverseTool implements McpTool
{
    use ValidatesWithFormRequest;

    public function __construct(
        private readonly DnsReverseService $service,
        private readonly Container $app,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::DnsReverse;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::DnsLookup;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Reverse DNS (PTR)',
            description: 'Finds the PTR names of a public IPv4 or IPv6 address and whether each name resolves back to the same address (forward-confirmed).',
            properties: [
                'ip' => ['type' => 'string', 'minLength' => 2, 'maxLength' => 45, 'description' => 'Public IP address.'],
            ],
            required: ['ip'],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $form = $this->validated(ReverseRequest::class, $arguments);

        return (new ReverseResultResource($this->service->reverse(ReverseData::fromRequest($form))))->resolve($request);
    }

    protected function container(): Container
    {
        return $this->app;
    }
}
