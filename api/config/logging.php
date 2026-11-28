<?php

use Monolog\Formatter\JsonFormatter;
use Monolog\Handler\NullHandler;
use Monolog\Handler\StreamHandler;
use Monolog\Processor\PsrLogMessageProcessor;

/*
| Containers log JSON lines to stderr; collection and retention belong to the
| runtime (Docker, log shipper). Request context (request_id) is attached via
| Laravel's Context and appears under "extra" in every record.
*/

$stderr = static fn (string $level): array => [
    'driver' => 'monolog',
    'level' => $level,
    'handler' => StreamHandler::class,
    'handler_with' => ['stream' => 'php://stderr'],
    'formatter' => JsonFormatter::class,
    'processors' => [PsrLogMessageProcessor::class],
];

return [

    'default' => env('LOG_CHANNEL', 'stderr'),

    'deprecations' => [
        'channel' => env('LOG_DEPRECATIONS_CHANNEL', 'null'),
        'trace' => env('LOG_DEPRECATIONS_TRACE', false),
    ],

    'channels' => [

        'stderr' => $stderr((string) env('LOG_LEVEL', 'info')),

        // Business-relevant actions (see App\Enums\Log\LogAction).
        'audit' => $stderr('info'),

        'single' => [
            'driver' => 'single',
            'path' => storage_path('logs/laravel.log'),
            'level' => env('LOG_LEVEL', 'debug'),
            'replace_placeholders' => true,
        ],

        'null' => [
            'driver' => 'monolog',
            'handler' => NullHandler::class,
        ],

        'emergency' => [
            'path' => storage_path('logs/laravel.log'),
        ],

    ],

];
