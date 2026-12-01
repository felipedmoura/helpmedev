<?php

namespace App\Enums;

/**
 * Cache key namespaces. Build concrete keys with {@see self::key()}.
 */
enum CacheKey: string
{
    case DnsLookup = 'dns.lookup';
    case DnsReverse = 'dns.reverse';
    case BrCep = 'br.cep';
    case BrCnpj = 'br.cnpj';
    case DomainRdap = 'domain.rdap';
    case ContentTopics = 'content.topics';
    case HealthDependency = 'health.dependency';
    case HealthHeartbeat = 'health.heartbeat';

    public function key(string ...$parts): string
    {
        return implode(':', [$this->value, ...$parts]);
    }
}
