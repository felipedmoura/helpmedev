<?php

namespace App\Services\Mcp\Tools;

use App\Data\Mcp\McpToolDefinition;
use App\Data\Tls\CheckData;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Requests\Tls\CheckRequest;
use App\Http\Resources\Tls\CheckResultResource;
use App\Services\TlsCheckService;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;

final class TlsCheckTool implements McpTool
{
    use ValidatesWithFormRequest;

    public function __construct(
        private readonly TlsCheckService $service,
        private readonly Container $app,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::TlsCheck;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::TlsCheck;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'TLS certificate and protocol check',
            description: 'Connects to a public host over TLS and returns the negotiated protocol and cipher, the certificate chain (subject, issuer, validity, days left, SANs, key type, SHA-256, PEM), whether the chain is trusted and covers the hostname, OCSP stapling, and which of TLS 1.0, 1.1, 1.2 and 1.3 the server accepts. No application data is sent. Private and internal addresses are refused. Paste the returned PEMs into the certificate tools to inspect them further.',
            properties: [
                'hostname' => ['type' => 'string', 'minLength' => 1, 'maxLength' => 253, 'description' => 'Public hostname, e.g. example.com. A scheme, path or :port is tolerated and stripped.'],
                'port' => ['type' => 'integer', 'enum' => CheckRequest::PORTS, 'default' => CheckRequest::DEFAULT_PORT, 'description' => 'TLS-on-connect port.'],
            ],
            required: ['hostname'],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $form = $this->validated(CheckRequest::class, $arguments);

        return (new CheckResultResource($this->service->check(CheckData::fromRequest($form))))->resolve($request);
    }

    protected function container(): Container
    {
        return $this->app;
    }
}
