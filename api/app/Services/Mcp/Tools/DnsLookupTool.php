<?php

namespace App\Services\Mcp\Tools;

use App\Data\Dns\LookupData;
use App\Data\Mcp\McpToolDefinition;
use App\Enums\Dns\DnsRecordType;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Requests\Dns\LookupRequest;
use App\Http\Resources\Dns\LookupResultResource;
use App\Services\DnsLookupService;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;

final class DnsLookupTool implements McpTool
{
    use ValidatesWithFormRequest;

    public function __construct(
        private readonly DnsLookupService $service,
        private readonly Container $app,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::DnsLookup;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::DnsLookup;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Look up DNS records',
            description: 'Resolves A, AAAA, CNAME, MX, NS and TXT records of a public hostname through a public resolver; each type reports ok, no_records, not_found, timeout or failed. Use TXT on _dmarc.<domain> or <selector>._domainkey.<domain> and pass the values to email_auth_analyze (local MCP server). Rate limited per client IP; answers may be cached for a minute.',
            properties: [
                'hostname' => ['type' => 'string', 'minLength' => 1, 'maxLength' => LookupRequest::MAX_HOSTNAME_LENGTH, 'description' => 'Public hostname, e.g. example.com (no scheme, no path).'],
                'types' => [
                    'type' => 'array',
                    'items' => ['type' => 'string', 'enum' => DnsRecordType::values()],
                    'minItems' => 1,
                    'maxItems' => count(DnsRecordType::cases()),
                    'uniqueItems' => true,
                    'description' => 'Record types.',
                ],
            ],
            required: ['hostname', 'types'],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $form = $this->validated(LookupRequest::class, $arguments);

        return (new LookupResultResource($this->service->lookup(LookupData::fromRequest($form))))->resolve($request);
    }

    protected function container(): Container
    {
        return $this->app;
    }
}
