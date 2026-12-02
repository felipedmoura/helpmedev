<?php

namespace App\Enums\Mcp;

/**
 * Network tools served over MCP (lookups through netkit, and the discovered content of ADR 0031). Names match the agent catalog of the web UI
 * (web-ui/src/features/Agents/tools/network.ts) so agents see one vocabulary everywhere.
 */
enum McpToolName: string
{
    case DnsLookup = 'dns_lookup';
    case DnsReverse = 'dns_reverse';
    case DomainRdap = 'domain_rdap';
    case WebInspect = 'web_inspect';
    case WebFiles = 'web_files';
    case TlsCheck = 'tls_check';
    case CepLookup = 'cep_lookup';
    case CnpjLookup = 'cnpj_lookup';
    case ContentSearch = 'content_search';
    case ContentTopics = 'content_topics';
    case ContentSources = 'content_sources';
    case ContentTechnology = 'content_technology';
}
