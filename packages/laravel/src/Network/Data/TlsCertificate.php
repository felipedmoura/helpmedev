<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

use DateTimeImmutable;

final readonly class TlsCertificate
{
    /**
     * @param bool $trusted Chain and host name verified against the system roots.
     * @param int $daysLeft Negative when expired.
     * @param list<string> $dnsNames
     */
    public function __construct(
        public string $version,
        public string $cipherSuite,
        public bool $trusted,
        public ?string $verifyError,
        public string $subject,
        public string $issuer,
        public DateTimeImmutable $notBefore,
        public DateTimeImmutable $notAfter,
        public int $daysLeft,
        public array $dnsNames,
        public string $keyType,
        public string $signatureAlgorithm,
        public string $serial,
        public string $sha256,
        public int $chainLength,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            (string) $data['version'],
            (string) $data['cipher_suite'],
            (bool) $data['trusted'],
            $data['verify_error'] ?? null,
            (string) $data['subject'],
            (string) $data['issuer'],
            new DateTimeImmutable($data['not_before']),
            new DateTimeImmutable($data['not_after']),
            (int) $data['days_left'],
            array_values($data['dns_names'] ?? []),
            (string) $data['key_type'],
            (string) $data['signature_algorithm'],
            (string) $data['serial'],
            (string) $data['sha256'],
            (int) $data['chain_length'],
        );
    }
}
