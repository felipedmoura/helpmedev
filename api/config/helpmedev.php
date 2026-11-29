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
    ],

    'dns' => [
        // Identical lookups are served from cache to protect the resolver and upstream DNS.
        'cache_ttl' => (int) env('DNS_LOOKUP_CACHE_TTL', 60),
    ],

    'health' => [
        // The probe job runs every minute; older heartbeats mean the queue or scheduler stalled.
        'heartbeat_max_age' => (int) env('HEALTH_HEARTBEAT_MAX_AGE', 180),
    ],

];
