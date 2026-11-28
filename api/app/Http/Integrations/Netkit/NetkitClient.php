<?php

namespace App\Http\Integrations\Netkit;

use App\Data\Dns\LookupData;
use App\Enums\Dns\DnsRecordType;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Middleware\AssignRequestId;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * HTTP client for the internal netkit service.
 *
 * Contract: services/netkit/api/openapi.yaml. No retries: callers are
 * interactive and a fast, explicit failure beats stacking timeouts.
 */
final class NetkitClient
{
    public const string TOKEN_HEADER = 'X-Internal-Token';

    /**
     * @return array<array-key, mixed> Raw lookup payload.
     *
     * @throws NetkitUnavailableException
     */
    public function lookupDns(LookupData $data): array
    {
        $response = $this->send('dns.lookup', fn (PendingRequest $request): Response => $request->post('/v1/dns/lookup', [
            'hostname' => $data->hostname,
            'types' => array_map(static fn (DnsRecordType $type): string => $type->value, $data->types),
        ]));

        $payload = $response->json();

        if (!is_array($payload)) {
            Log::warning('netkit.invalid_payload', ['operation' => 'dns.lookup']);

            throw new NetkitUnavailableException;
        }

        return $payload;
    }

    /**
     * @return int Round-trip latency in milliseconds.
     *
     * @throws NetkitUnavailableException
     */
    public function ping(): int
    {
        $startedAt = hrtime(true);

        $this->send('health', fn (PendingRequest $request): Response => $request->get('/healthz'));

        return (int) round((hrtime(true) - $startedAt) / 1e6);
    }

    /**
     * @param callable(PendingRequest): Response $call
     *
     * @throws NetkitUnavailableException
     */
    private function send(string $operation, callable $call): Response
    {
        try {
            $response = $call($this->request());
        } catch (ConnectionException $e) {
            Log::warning('netkit.unreachable', ['operation' => $operation, 'reason' => $e->getMessage()]);

            throw new NetkitUnavailableException($e);
        }

        if ($response->failed()) {
            Log::warning('netkit.request_failed', ['operation' => $operation, 'status' => $response->status()]);

            throw new NetkitUnavailableException($response->toException());
        }

        return $response;
    }

    private function request(): PendingRequest
    {
        /** @var array{url: string, token: string|null, timeout: float, connect_timeout: float} $config */
        $config = config('services.netkit');

        $headers = [AssignRequestId::HEADER => (string) Context::get('request_id', '')];

        if ($config['token']) {
            $headers[self::TOKEN_HEADER] = $config['token'];
        }

        return Http::baseUrl($config['url'])
            ->acceptJson()
            ->asJson()
            ->timeout($config['timeout'])
            ->connectTimeout($config['connect_timeout'])
            ->withHeaders($headers);
    }
}
