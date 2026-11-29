<?php

namespace App\Http\Resources\Web;

use App\Data\Web\InspectHop;
use App\Data\Web\InspectResult;
use App\Data\Web\TlsInfo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property InspectResult $resource
 */
final class InspectResultResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'url' => $this->resource->url,
            'final_url' => $this->resource->finalUrl,
            'duration_ms' => $this->resource->durationMs,
            'too_many_redirects' => $this->resource->tooManyRedirects,
            'hops' => array_map(static fn (InspectHop $hop): array => [
                'url' => $hop->url,
                'status' => $hop->status,
                'status_text' => $hop->statusText,
                'protocol' => $hop->protocol,
                'duration_ms' => $hop->durationMs,
                'headers' => (object) $hop->headers,
                'location' => $hop->location,
                'error' => $hop->error,
                'tls' => $hop->tls === null ? null : self::tls($hop->tls),
            ], $this->resource->hops),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function tls(TlsInfo $tls): array
    {
        return [
            'version' => $tls->version,
            'cipher_suite' => $tls->cipherSuite,
            'trusted' => $tls->trusted,
            'verify_error' => $tls->verifyError,
            'subject' => $tls->subject,
            'issuer' => $tls->issuer,
            'not_before' => $tls->notBefore,
            'not_after' => $tls->notAfter,
            'days_left' => $tls->daysLeft,
            'dns_names' => $tls->dnsNames,
            'key_type' => $tls->keyType,
            'signature_algorithm' => $tls->signatureAlgorithm,
            'serial' => $tls->serial,
            'sha256' => $tls->sha256,
            'chain_length' => $tls->chainLength,
        ];
    }

    /**
     * The response echoes user input and server headers; keep it out of shared caches.
     *
     * @param JsonResponse $response
     */
    public function withResponse(Request $request, $response): void
    {
        $response->headers->set('Cache-Control', 'no-store');
    }
}
