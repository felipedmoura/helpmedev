<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

use DateTimeImmutable;

/** One certificate of the chain a server presented. */
final readonly class ServerCertificate
{
    /**
     * @param int $daysLeft Negative when expired.
     * @param list<string> $dnsNames
     * @param list<string> $ipAddresses
     */
    public function __construct(
        public string $subject,
        public string $issuer,
        public DateTimeImmutable $notBefore,
        public DateTimeImmutable $notAfter,
        public int $daysLeft,
        public array $dnsNames,
        public array $ipAddresses,
        public string $keyType,
        public string $signatureAlgorithm,
        public string $serial,
        public string $sha256,
        public bool $isCa,
        public string $pem,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            (string) $data['subject'],
            (string) $data['issuer'],
            new DateTimeImmutable($data['not_before']),
            new DateTimeImmutable($data['not_after']),
            (int) $data['days_left'],
            array_values($data['dns_names'] ?? []),
            array_values($data['ip_addresses'] ?? []),
            (string) $data['key_type'],
            (string) $data['signature_algorithm'],
            (string) $data['serial'],
            (string) $data['sha256'],
            (bool) $data['is_ca'],
            (string) $data['pem'],
        );
    }
}
