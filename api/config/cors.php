<?php

return [

    /*
    | The web UI is served same-origin behind nginx in production, so CORS is
    | only needed when the UI runs on another origin (local tooling, forks).
    | Origins are an explicit allow-list; there are no credentials to share.
    */

    'paths' => ['api/*'],

    'allowed_methods' => ['GET', 'POST', 'OPTIONS'],

    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', '')),
    ))),

    'allowed_origins_patterns' => [],

    // MCP clients add the protocol version, routing headers and, on private deployments, a bearer token.
    'allowed_headers' => ['Accept', 'Accept-Language', 'Content-Type', 'X-Request-Id', 'Authorization', 'MCP-Protocol-Version', 'Mcp-Method', 'Mcp-Name'],

    'exposed_headers' => ['X-Request-Id', 'Retry-After', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'],

    'max_age' => 3600,

    'supports_credentials' => false,

];
