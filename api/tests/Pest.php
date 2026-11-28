<?php

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

pest()->extend(TestCase::class)->in('Feature', 'Unit');

/**
 * A well-formed netkit DNS lookup payload.
 *
 * @param list<array{type: string, status: string, records: list<array{value: string, priority?: int}>}>|null $results
 * @return array<string, mixed>
 */
function netkitLookupPayload(string $hostname = 'example.com', ?array $results = null): array
{
    return [
        'hostname' => $hostname,
        'resolver' => '1.1.1.1:53',
        'duration_ms' => 12,
        'results' => $results ?? [
            ['type' => 'A', 'status' => 'ok', 'records' => [['value' => '93.184.215.14']]],
            ['type' => 'MX', 'status' => 'ok', 'records' => [['value' => 'mail.example.com.', 'priority' => 10]]],
        ],
    ];
}

function fakeNetkit(mixed $lookup = null, int $status = 200): void
{
    Http::preventStrayRequests();
    Http::fake([
        'netkit.test/healthz' => Http::response(['status' => 'up']),
        'netkit.test/v1/dns/lookup' => Http::response($lookup ?? netkitLookupPayload(), $status),
    ]);
}
