<?php

namespace App\Http\Resources\Tls;

use App\Data\Tls\Certificate;
use App\Data\Tls\CheckResult;
use App\Data\Tls\Protocol;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property CheckResult $resource
 */
final class CheckResultResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $session = $this->resource->session;
        $trust = $this->resource->trust;

        return [
            'host' => $this->resource->host,
            'port' => $this->resource->port,
            'duration_ms' => $this->resource->durationMs,
            'error' => $this->resource->error,
            'session' => $session === null ? null : [
                'version' => $session->version,
                'cipher_suite' => $session->cipherSuite,
                'alpn' => $session->alpn,
                'ocsp_stapled' => $session->ocspStapled,
            ],
            'trust' => $trust === null ? null : [
                'trusted' => $trust->trusted,
                'hostname_matches' => $trust->hostnameMatches,
                'verify_error' => $trust->verifyError,
            ],
            'chain' => array_map(static fn (Certificate $certificate): array => [
                'subject' => $certificate->subject,
                'issuer' => $certificate->issuer,
                'not_before' => $certificate->notBefore,
                'not_after' => $certificate->notAfter,
                'days_left' => $certificate->daysLeft,
                'dns_names' => $certificate->dnsNames,
                'ip_addresses' => $certificate->ipAddresses,
                'key_type' => $certificate->keyType,
                'signature_algorithm' => $certificate->signatureAlgorithm,
                'serial' => $certificate->serial,
                'sha256' => $certificate->sha256,
                'is_ca' => $certificate->isCa,
                'pem' => $certificate->pem,
            ], $this->resource->chain),
            'protocols' => array_map(static fn (Protocol $protocol): array => [
                'name' => $protocol->name,
                'supported' => $protocol->supported,
            ], $this->resource->protocols),
        ];
    }

    /**
     * Live, time-sensitive data about a host the caller named: never stored by shared caches.
     *
     * @param JsonResponse $response
     */
    public function withResponse(Request $request, $response): void
    {
        $response->headers->set('Cache-Control', 'no-store');
    }
}
