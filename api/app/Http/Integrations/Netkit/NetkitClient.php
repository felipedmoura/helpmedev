<?php

namespace App\Http\Integrations\Netkit;

use App\Data\Br\CepData;
use App\Data\Br\CnpjData;
use App\Data\Dns\LookupData;
use App\Data\Dns\ReverseData;
use App\Data\Domain\RdapData;
use App\Data\Netkit\FetchData;
use App\Data\Netkit\FetchResult;
use App\Data\Tls\CheckData;
use App\Data\Web\FilesData;
use App\Data\Web\InspectData;
use App\Enums\Dns\DnsRecordType;
use App\Exceptions\Netkit\FetchFailedException;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Middleware\AssignRequestId;
use App\Telemetry\Tracing;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use OpenTelemetry\API\Trace\SpanInterface;
use OpenTelemetry\API\Trace\SpanKind;
use OpenTelemetry\API\Trace\StatusCode;
use OpenTelemetry\SemConv\Attributes\HttpAttributes;
use OpenTelemetry\SemConv\Attributes\ServerAttributes;
use UnexpectedValueException;

/**
 * HTTP client for the internal netkit service.
 *
 * Contract: services/netkit/api/openapi.yaml. No retries: callers are
 * interactive and a fast, explicit failure beats stacking timeouts.
 */
final class NetkitClient
{
    public const string TOKEN_HEADER = 'X-Internal-Token';

    public function __construct(
        private readonly Tracing $tracing,
    ) {}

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
     * @return array<array-key, mixed> Raw reverse lookup payload.
     *
     * @throws NetkitUnavailableException
     */
    public function reverseDns(ReverseData $data): array
    {
        $response = $this->send('dns.reverse', fn (PendingRequest $request): Response => $request->post('/v1/dns/reverse', ['ip' => $data->ip]));

        $payload = $response->json();

        if (!is_array($payload)) {
            Log::warning('netkit.invalid_payload', ['operation' => 'dns.reverse']);

            throw new NetkitUnavailableException;
        }

        return $payload;
    }

    /**
     * @return array<array-key, mixed> Raw inspection payload.
     *
     * @throws NetkitUnavailableException
     */
    public function inspectWeb(InspectData $data): array
    {
        $response = $this->send(
            'web.inspect',
            fn (PendingRequest $request): Response => $request->post('/v1/web/inspect', ['url' => $data->url]),
            timeout: (float) config('services.netkit.inspect_timeout'),
        );

        $payload = $response->json();

        if (!is_array($payload)) {
            Log::warning('netkit.invalid_payload', ['operation' => 'web.inspect']);

            throw new NetkitUnavailableException;
        }

        return $payload;
    }

    /**
     * @return array<array-key, mixed> Raw TLS check payload.
     *
     * @throws NetkitUnavailableException
     */
    public function checkTls(CheckData $data): array
    {
        $response = $this->send(
            'tls.check',
            fn (PendingRequest $request): Response => $request->post('/v1/tls/check', ['host' => $data->hostname, 'port' => $data->port]),
            timeout: (float) config('services.netkit.inspect_timeout'),
        );

        $payload = $response->json();

        if (!is_array($payload)) {
            Log::warning('netkit.invalid_payload', ['operation' => 'tls.check']);

            throw new NetkitUnavailableException;
        }

        return $payload;
    }

    /**
     * @return array<array-key, mixed> Raw site files payload.
     *
     * @throws NetkitUnavailableException
     */
    public function readSiteFiles(FilesData $data): array
    {
        $response = $this->send(
            'web.files',
            fn (PendingRequest $request): Response => $request->post('/v1/web/files', ['url' => $data->url]),
            timeout: (float) config('services.netkit.inspect_timeout'),
        );

        $payload = $response->json();

        if (!is_array($payload)) {
            Log::warning('netkit.invalid_payload', ['operation' => 'web.files']);

            throw new NetkitUnavailableException;
        }

        return $payload;
    }

    /**
     * Netkit answers 404 (not registered) and 422 (TLD without RDAP) for ordinary outcomes: both are returned as
     * the error body so the caller can report them, instead of being treated as an outage.
     *
     * @return array<array-key, mixed> Raw RDAP payload, or `['error' => ['code' => …]]`.
     *
     * @throws NetkitUnavailableException
     */
    public function lookupRdap(RdapData $data): array
    {
        $response = $this->send(
            'domain.rdap',
            fn (PendingRequest $request): Response => $request->post('/v1/rdap/domain', ['domain' => $data->hostname]),
            timeout: (float) config('services.netkit.inspect_timeout'),
            tolerate: [404, 422],
        );

        $payload = $response->json();

        if (!is_array($payload)) {
            Log::warning('netkit.invalid_payload', ['operation' => 'domain.rdap']);

            throw new NetkitUnavailableException;
        }

        return $payload;
    }

    /**
     * Netkit answers 404 when BrasilAPI has no record: returned as the error body, not treated as an outage.
     *
     * @return array<array-key, mixed> Raw CEP payload, or `['error' => ['code' => 'not_found']]`.
     *
     * @throws NetkitUnavailableException
     */
    public function lookupCep(CepData $data): array
    {
        return $this->brLookup('br.cep', '/v1/br/cep', ['cep' => $data->cep]);
    }

    /**
     * @return array<array-key, mixed> Raw CNPJ payload, or `['error' => ['code' => 'not_found']]`.
     *
     * @throws NetkitUnavailableException
     */
    public function lookupCnpj(CnpjData $data): array
    {
        return $this->brLookup('br.cnpj', '/v1/br/cnpj', ['cnpj' => $data->cnpj]);
    }

    /**
     * @param array<string, string> $body
     * @return array<array-key, mixed>
     *
     * @throws NetkitUnavailableException
     */
    private function brLookup(string $operation, string $path, array $body): array
    {
        $response = $this->send(
            $operation,
            fn (PendingRequest $request): Response => $request->post($path, $body),
            timeout: (float) config('services.netkit.inspect_timeout'),
            tolerate: [404],
        );

        $payload = $response->json();

        if (!is_array($payload)) {
            Log::warning('netkit.invalid_payload', ['operation' => $operation]);

            throw new NetkitUnavailableException;
        }

        return $payload;
    }

    /**
     * Allow-listed GET of a content source (ADR 0032). Netkit answers 400 and 502 for outcomes that belong to one
     * source (host not allowed, source unreachable, too large, wrong content type): they become
     * {@see FetchFailedException}. Anything else, including the route being absent because fetching is disabled in
     * netkit, is an unavailable netkit. The URL and credential are never logged.
     *
     * @throws NetkitUnavailableException
     * @throws FetchFailedException
     */
    public function fetch(FetchData $data): FetchResult
    {
        $response = $this->send(
            'content.fetch',
            fn (PendingRequest $request): Response => $request->post('/v1/fetch', $data->toNetkit()),
            timeout: (float) config('services.netkit.inspect_timeout'),
            tolerate: [400, 502],
        );

        $payload = $response->json();

        if (!is_array($payload)) {
            Log::warning('netkit.invalid_payload', ['operation' => 'content.fetch']);

            throw new NetkitUnavailableException;
        }

        if ($response->failed()) {
            $error = is_array($payload['error'] ?? null) ? $payload['error'] : [];

            throw new FetchFailedException(
                is_string($error['code'] ?? null) ? $error['code'] : 'source_unavailable',
                is_string($error['message'] ?? null) ? $error['message'] : null,
            );
        }

        try {
            return FetchResult::fromNetkit($payload);
        } catch (UnexpectedValueException) {
            Log::warning('netkit.invalid_payload', ['operation' => 'content.fetch']);

            throw new NetkitUnavailableException;
        }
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
     * @param list<int> $tolerate HTTP statuses that are valid answers for this operation.
     *
     * @throws NetkitUnavailableException
     */
    private function send(string $operation, callable $call, ?float $timeout = null, array $tolerate = []): Response
    {
        return $this->tracing->inSpan(
            name: "netkit {$operation}",
            kind: SpanKind::KIND_CLIENT,
            attributes: [ServerAttributes::SERVER_ADDRESS => (string) parse_url((string) config('services.netkit.url'), PHP_URL_HOST)],
            callback: function (SpanInterface $span) use ($operation, $call, $timeout, $tolerate): Response {
                try {
                    // Headers are built inside the span so `traceparent` points at it.
                    $response = $call($this->request($timeout));
                } catch (ConnectionException $e) {
                    Log::warning('netkit.unreachable', ['operation' => $operation, 'reason' => $e->getMessage()]);

                    throw new NetkitUnavailableException($e);
                }

                $span->setAttribute(HttpAttributes::HTTP_RESPONSE_STATUS_CODE, $response->status());

                if ($response->failed() && !in_array($response->status(), $tolerate, true)) {
                    $span->setStatus(StatusCode::STATUS_ERROR);
                    Log::warning('netkit.request_failed', ['operation' => $operation, 'status' => $response->status()]);

                    throw new NetkitUnavailableException($response->toException());
                }

                return $response;
            },
        );
    }

    private function request(?float $timeout = null): PendingRequest
    {
        /** @var array{url: string, token: string|null, timeout: float, connect_timeout: float} $config */
        $config = config('services.netkit');

        $headers = [
            AssignRequestId::HEADER => (string) Context::get('request_id', ''),
            ...$this->tracing->propagationHeaders(),
        ];

        if ($config['token']) {
            $headers[self::TOKEN_HEADER] = $config['token'];
        }

        return Http::baseUrl($config['url'])
            ->acceptJson()
            ->asJson()
            ->timeout($timeout ?? $config['timeout'])
            ->connectTimeout($config['connect_timeout'])
            ->withHeaders($headers);
    }
}
