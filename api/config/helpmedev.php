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
        // Each TLS check opens five connections and each site read five requests, hence the same low default.
        'tls_check' => (int) env('RATE_LIMIT_TLS_CHECK', 10),
        'site_files' => (int) env('RATE_LIMIT_SITE_FILES', 10),
        'domain_rdap' => (int) env('RATE_LIMIT_DOMAIN_RDAP', 10),
        'br_lookup' => (int) env('RATE_LIMIT_BR_LOOKUP', 20),
        'roadmap_vote' => (int) env('RATE_LIMIT_ROADMAP_VOTE', 30),
        // Every JSON-RPC message to the MCP endpoint; tool calls also count against their tool's own limit.
        'mcp' => (int) env('RATE_LIMIT_MCP', 120),
        'content' => (int) env('RATE_LIMIT_CONTENT', 120),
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

    /*
    | Automated content ingestion (ADR 0031). Everything has a default: the platform works with none of these set.
    */
    'content' => [
        // Master switch for scheduled collection. The catalog and every tool work with it off.
        'ingestion_enabled' => (bool) env('CONTENT_INGESTION_ENABLED', true),
        'default_interval_minutes' => (int) env('CONTENT_DEFAULT_INTERVAL_MINUTES', 60),
        // Newest items kept from one fetch; protects the database from a feed that suddenly returns thousands.
        'max_items_per_run' => (int) env('CONTENT_MAX_ITEMS_PER_RUN', 100),
        // Items scoring below this wait in quarantine instead of being published (below half of it: rejected).
        'auto_publish_min_quality' => (float) env('CONTENT_AUTO_PUBLISH_MIN_QUALITY', 0.4),
        // Sources reliability below this value always go to review, whatever the item scores.
        'review_below_reliability' => (int) env('CONTENT_REVIEW_BELOW_RELIABILITY', 40),
        'archive_after_days' => (int) env('CONTENT_ARCHIVE_AFTER_DAYS', 90),
        'purge_rejected_after_days' => (int) env('CONTENT_PURGE_REJECTED_AFTER_DAYS', 30),
        'run_retention_days' => (int) env('CONTENT_RUN_RETENTION_DAYS', 30),
        // Tries per request for transient failures (timeouts, 5xx), with exponential backoff and jitter.
        'fetch_max_attempts' => (int) env('CONTENT_FETCH_MAX_ATTEMPTS', 3),
        // Requests per minute to one external host, across all sources, as a courtesy and a safety net.
        'host_requests_per_minute' => (int) env('CONTENT_HOST_REQUESTS_PER_MINUTE', 30),
        // Optional credentials raise rate limits of some sources. Never sent to the browser, never logged.
        'credentials' => [
            'github_token' => env('GITHUB_TOKEN') ?: null,
            'stack_exchange_key' => env('STACK_EXCHANGE_KEY') ?: null,
        ],
    ],

    'health' => [
        // The probe job runs every minute; older heartbeats mean the queue or scheduler stalled.
        'heartbeat_max_age' => (int) env('HEALTH_HEARTBEAT_MAX_AGE', 180),
    ],

];
