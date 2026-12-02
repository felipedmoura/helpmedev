<?php

namespace App\Services\Mcp;

use App\Enums\Mcp\McpToolName;
use App\Services\Mcp\Tools\CepLookupTool;
use App\Services\Mcp\Tools\CnpjLookupTool;
use App\Services\Mcp\Tools\ContentSearchTool;
use App\Services\Mcp\Tools\ContentSourcesTool;
use App\Services\Mcp\Tools\ContentTechnologyTool;
use App\Services\Mcp\Tools\ContentTopicsTool;
use App\Services\Mcp\Tools\DnsLookupTool;
use App\Services\Mcp\Tools\DnsReverseTool;
use App\Services\Mcp\Tools\DomainRdapTool;
use App\Services\Mcp\Tools\McpTool;
use App\Services\Mcp\Tools\TlsCheckTool;
use App\Services\Mcp\Tools\WebFilesTool;
use App\Services\Mcp\Tools\WebInspectTool;
use Illuminate\Contracts\Container\Container;

/**
 * Explicit list of the tools served over MCP, in `tools/list` order. Tools are resolved lazily from the container.
 */
final class McpToolRegistry
{
    /** @var array<string, class-string<McpTool>> */
    private const array TOOLS = [
        McpToolName::DnsLookup->value => DnsLookupTool::class,
        McpToolName::DnsReverse->value => DnsReverseTool::class,
        McpToolName::DomainRdap->value => DomainRdapTool::class,
        McpToolName::WebInspect->value => WebInspectTool::class,
        McpToolName::WebFiles->value => WebFilesTool::class,
        McpToolName::TlsCheck->value => TlsCheckTool::class,
        McpToolName::CepLookup->value => CepLookupTool::class,
        McpToolName::CnpjLookup->value => CnpjLookupTool::class,
        McpToolName::ContentSearch->value => ContentSearchTool::class,
        McpToolName::ContentTopics->value => ContentTopicsTool::class,
        McpToolName::ContentSources->value => ContentSourcesTool::class,
        McpToolName::ContentTechnology->value => ContentTechnologyTool::class,
    ];

    public function __construct(
        private readonly Container $container,
    ) {}

    /**
     * @return list<McpTool>
     */
    public function all(): array
    {
        return array_map(fn (McpToolName $name): McpTool => $this->get($name), McpToolName::cases());
    }

    public function get(McpToolName $name): McpTool
    {
        return $this->container->make(self::TOOLS[$name->value]);
    }
}
