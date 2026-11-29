<?php

namespace App\Enums\Mcp;

/**
 * Network tools served over MCP. Names match the agent catalog of the web UI
 * (web-ui/src/features/Agents/tools/network.ts) so agents see one vocabulary everywhere.
 */
enum McpToolName: string
{
    case DnsLookup = 'dns_lookup';
    case DnsReverse = 'dns_reverse';
    case DomainRdap = 'domain_rdap';
    case WebInspect = 'web_inspect';
    case CepLookup = 'cep_lookup';
    case CnpjLookup = 'cnpj_lookup';
}
