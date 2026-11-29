<?php

namespace App\Services\Mcp\Tools;

use App\Data\Domain\RdapData;
use App\Data\Mcp\McpToolDefinition;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Requests\Domain\RdapRequest;
use App\Http\Resources\Domain\RdapResultResource;
use App\Services\DomainRdapService;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;

final class DomainRdapTool implements McpTool
{
    use ValidatesWithFormRequest;

    public function __construct(
        private readonly DomainRdapService $service,
        private readonly Container $app,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::DomainRdap;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::DomainRdap;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Domain registration (RDAP)',
            description: 'Asks the registry of a domain\'s TLD over RDAP for registrar, status codes, creation/expiry/update dates, name servers and DNSSEC. Outcome is found, not_registered or unsupported_tld. Contact data is never returned.',
            properties: [
                'hostname' => ['type' => 'string', 'minLength' => 1, 'maxLength' => 253, 'description' => 'Registrable domain, e.g. example.com.'],
            ],
            required: ['hostname'],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $form = $this->validated(RdapRequest::class, $arguments);

        return (new RdapResultResource($this->service->lookup(RdapData::fromRequest($form))))->resolve($request);
    }

    protected function container(): Container
    {
        return $this->app;
    }
}
