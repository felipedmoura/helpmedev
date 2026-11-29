<?php

namespace App\Services\Mcp\Tools;

use App\Data\Mcp\McpToolDefinition;
use App\Data\Web\InspectData;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Requests\Web\InspectRequest;
use App\Http\Resources\Web\InspectResultResource;
use App\Rules\PublicUrl;
use App\Services\WebInspectService;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;

final class WebInspectTool implements McpTool
{
    use ValidatesWithFormRequest;

    public function __construct(
        private readonly WebInspectService $service,
        private readonly Container $app,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::WebInspect;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::WebInspect;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Inspect a URL (redirects, headers, TLS)',
            description: 'Requests a public http(s) URL without reading the body and returns every redirect hop with status, response headers and timing, plus the TLS certificate (issuer, validity, SANs, days left). Private and internal addresses are refused. Combine with csp_analyze (local MCP server) on the content-security-policy header.',
            properties: [
                'url' => ['type' => 'string', 'minLength' => 4, 'maxLength' => PublicUrl::MAX_LENGTH, 'description' => 'Public http(s) URL on port 80, 443, 8080 or 8443.'],
            ],
            required: ['url'],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $form = $this->validated(InspectRequest::class, $arguments);

        return (new InspectResultResource($this->service->inspect(InspectData::fromRequest($form))))->resolve($request);
    }

    protected function container(): Container
    {
        return $this->app;
    }
}
