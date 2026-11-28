<?php

return [

    /*
    | OpenTelemetry tracing. Disabled by default: no spans are created or exported.
    | When enabled, spans go to an OTLP/HTTP endpoint (Jaeger in the `observability`
    | Compose profile). Spans never contain request bodies, query strings, client
    | IPs or tool input (see App\Http\Middleware\TraceRequest).
    */

    'enabled' => (bool) env('OTEL_ENABLED', false),

    'service_name' => env('OTEL_SERVICE_NAME', 'helpmedev-api'),

    // Base URL of the collector; `/v1/traces` is appended.
    'endpoint' => rtrim((string) env('OTEL_EXPORTER_OTLP_ENDPOINT', 'http://jaeger:4318'), '/'),

    // Fraction of new traces recorded (0.0–1.0). Child spans follow their parent's decision.
    'sample_ratio' => (float) env('OTEL_TRACES_SAMPLER_RATIO', 1.0),

    // Seconds; exporting must never slow requests noticeably.
    'export_timeout' => (float) env('OTEL_EXPORTER_OTLP_TIMEOUT', 2),

];
