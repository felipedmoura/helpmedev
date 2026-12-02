<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network;

use HelpMeDev\Laravel\Network\Data\CepLookup;
use HelpMeDev\Laravel\Network\Data\CnpjLookup;
use HelpMeDev\Laravel\Network\Data\DnsLookup;
use HelpMeDev\Laravel\Network\Data\DomainRdap;
use HelpMeDev\Laravel\Network\Data\ReverseDns;
use HelpMeDev\Laravel\Network\Data\SiteFiles;
use HelpMeDev\Laravel\Network\Data\TlsCheck;
use HelpMeDev\Laravel\Network\Data\WebInspection;
use HelpMeDev\Laravel\Network\Enums\ApiErrorCode;
use HelpMeDev\Laravel\Network\Enums\DnsRecordType;
use HelpMeDev\Laravel\Network\Exceptions\HelpMeDevException;
use HelpMeDev\Laravel\Network\Exceptions\RateLimitedException;
use HelpMeDev\Laravel\Network\Exceptions\ValidationFailedException;
use Illuminate\Contracts\Translation\Translator;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory as Http;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;

/**
 * Client of the HelpMeDev API's network tools. Each call sends one anonymous POST and returns typed data;
 * failures throw a subclass of HelpMeDevException. The app's locale is sent as `Accept-Language`, so API messages
 * come back translated.
 */
final class HelpMeDevClient
{
    public function __construct(
        private readonly Http $http,
        private readonly Translator $translator,
        private readonly ?string $baseUrl,
        private readonly float $timeout = 15,
    ) {}

    /** @param  list<DnsRecordType|string>  $types  Record types to resolve (default: all). */
    public function dnsLookup(string $hostname, array $types = []): DnsLookup
    {
        $types = $types === [] ? DnsRecordType::cases() : $types;

        return DnsLookup::fromArray($this->post('tools/dns/lookup', [
            'hostname' => $hostname,
            'types' => array_map(fn (DnsRecordType|string $type): string => $type instanceof DnsRecordType ? $type->value : strtoupper($type), $types),
        ]));
    }

    public function reverseDns(string $ip): ReverseDns
    {
        return ReverseDns::fromArray($this->post('tools/dns/reverse', ['ip' => $ip]));
    }

    public function domainRdap(string $hostname): DomainRdap
    {
        return DomainRdap::fromArray($this->post('tools/domain/rdap', ['hostname' => $hostname]));
    }

    public function cep(string $cep): CepLookup
    {
        return CepLookup::fromArray($this->post('tools/br/cep', ['cep' => $cep]));
    }

    public function cnpj(string $cnpj): CnpjLookup
    {
        return CnpjLookup::fromArray($this->post('tools/br/cnpj', ['cnpj' => $cnpj]));
    }

    public function inspectUrl(string $url): WebInspection
    {
        return WebInspection::fromArray($this->post('tools/web/inspect', ['url' => $url]));
    }

    /**
     * Connects to a public host over TLS and reports its certificate chain, trust and accepted protocol versions.
     * The port, when given, must be one of 443, 465, 636, 853, 993, 995 or 8443.
     */
    public function tlsCheck(string $hostname, ?int $port = null): TlsCheck
    {
        return TlsCheck::fromArray($this->post('tools/tls/check', ['hostname' => $hostname] + ($port === null ? [] : ['port' => $port])));
    }

    /** Reads the home page, robots.txt, sitemap.xml, security.txt and llms.txt from the origin of a public URL. */
    public function siteFiles(string $url): SiteFiles
    {
        return SiteFiles::fromArray($this->post('tools/web/files', ['url' => $url]));
    }

    /**
     * @param array<string, mixed> $payload
     * @return array<string, mixed> The `data` object of the response.
     */
    private function post(string $path, array $payload): array
    {
        try {
            $response = $this->request()->post($path, $payload);
        } catch (ConnectionException $exception) {
            throw new HelpMeDevException('The HelpMeDev API could not be reached: '.$exception->getMessage());
        }

        if ($response->failed()) {
            throw $this->exceptionFor($response);
        }

        $data = $response->json('data');

        if (!is_array($data)) {
            throw new HelpMeDevException('The HelpMeDev API answered with an unexpected body.', $response->status());
        }

        return $data;
    }

    private function request(): PendingRequest
    {
        if ($this->baseUrl === null || $this->baseUrl === '') {
            throw new HelpMeDevException('Set HELPMEDEV_API_URL (config helpmedev.base_url) to the HelpMeDev API base URL.');
        }

        return $this->http
            ->baseUrl(rtrim($this->baseUrl, '/').'/')
            ->acceptJson()
            ->asJson()
            ->timeout((int) ceil($this->timeout))
            ->withHeaders(['Accept-Language' => $this->translator->getLocale()]);
    }

    private function exceptionFor(Response $response): HelpMeDevException
    {
        $body = $response->json();
        $body = is_array($body) ? $body : [];
        $message = (string) ($body['message'] ?? 'The HelpMeDev API returned an error.');
        $code = ApiErrorCode::tryFrom((string) ($body['code'] ?? ''));
        $requestId = isset($body['request_id']) ? (string) $body['request_id'] : $response->header('X-Request-Id');

        return match ($code) {
            ApiErrorCode::ValidationFailed => new ValidationFailedException($message, (array) ($body['errors'] ?? []), $requestId),
            ApiErrorCode::RateLimited => new RateLimitedException($message, $this->retryAfter($response), $requestId),
            default => new HelpMeDevException($message, $response->status(), $code, $requestId),
        };
    }

    private function retryAfter(Response $response): ?int
    {
        $value = $response->header('Retry-After');

        return is_numeric($value) ? (int) $value : null;
    }
}
