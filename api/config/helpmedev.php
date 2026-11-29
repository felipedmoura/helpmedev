<?php

return [

    /*
    | Public API metadata exposed by GET /api/v1.
    */
    'version' => env('HELPMEDEV_VERSION', '0.1.0'),

    'documentation_url' => env('HELPMEDEV_DOCUMENTATION_URL'),

    /*
    | Requests per minute, per client IP.
    */
    'rate_limits' => [
        'api' => (int) env('RATE_LIMIT_API', 120),
        'dns_lookup' => (int) env('RATE_LIMIT_DNS_LOOKUP', 20),
        'web_inspect' => (int) env('RATE_LIMIT_WEB_INSPECT', 10),
        'domain_rdap' => (int) env('RATE_LIMIT_DOMAIN_RDAP', 10),
        'br_lookup' => (int) env('RATE_LIMIT_BR_LOOKUP', 20),
        'roadmap_vote' => (int) env('RATE_LIMIT_ROADMAP_VOTE', 30),
        // Every JSON-RPC message to the MCP endpoint; tool calls also count against their tool's own limit.
        'mcp' => (int) env('RATE_LIMIT_MCP', 120),
    ],

    'mcp' => [
        // Empty: public endpoint, like the REST API. Set it on private deployments to require `Authorization: Bearer`.
        'token' => env('MCP_TOKEN') ?: null,
    ],

    'dns' => [
        // Identical lookups are served from cache to protect the resolver and upstream DNS.
        'cache_ttl' => (int) env('DNS_LOOKUP_CACHE_TTL', 60),
    ],

    'rdap' => [
        // Registries rate-limit clients; identical lookups are answered from cache.
        'cache_ttl' => (int) env('RDAP_CACHE_TTL', 600),
    ],

    'br' => [
        // Public records change slowly; caching keeps each number from being sent to BrasilAPI again (ADR 0021).
        'cep_cache_ttl' => (int) env('BR_CEP_CACHE_TTL', 604800),
        'cnpj_cache_ttl' => (int) env('BR_CNPJ_CACHE_TTL', 86400),
    ],

    'health' => [
        // The probe job runs every minute; older heartbeats mean the queue or scheduler stalled.
        'heartbeat_max_age' => (int) env('HEALTH_HEARTBEAT_MAX_AGE', 180),
    ],

];
