<?php

namespace App\Enums;

/**
 * Named rate limiters registered in AppServiceProvider.
 */
enum RateLimit: string
{
    case Api = 'api';
    case DnsLookup = 'dns-lookup';
    case WebInspect = 'web-inspect';
    case DomainRdap = 'domain-rdap';
    case BrLookup = 'br-lookup';
    case RoadmapVote = 'roadmap-vote';
    case Mcp = 'mcp';
    case Content = 'content';
}
