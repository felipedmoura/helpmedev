<?php

namespace App\Data\Tls;

use UnexpectedValueException;

/**
 * One certificate of the presented chain, leaf first. Public data by nature.
 */
final readonly class Certificate
{
    /**
     * @param list<string> $dnsNames
     * @param list<string> $ipAddresses
     */
    public function __construct(
        public string $subject,
        public string $issuer,
        public string $notBefore,
        public string $notAfter,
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

    /**
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException
     */
    public static function fromNetkit(array $payload): self
    {
        foreach (['subject', 'issuer', 'not_before', 'not_after', 'key_type', 'signature_algorithm', 'serial', 'sha256', 'pem'] as $key) {
            if (!is_string($payload[$key] ?? null)) {
                throw new UnexpectedValueException("Malformed netkit certificate payload: {$key}.");
            }
        }

        if (!is_int($payload['days_left'] ?? null) || !is_bool($payload['is_ca'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit certificate payload.');
        }

        return new self(
            subject: $payload['subject'],
            issuer: $payload['issuer'],
            notBefore: $payload['not_before'],
            notAfter: $payload['not_after'],
            daysLeft: $payload['days_left'],
            dnsNames: self::strings($payload['dns_names'] ?? []),
            ipAddresses: self::strings($payload['ip_addresses'] ?? []),
            keyType: $payload['key_type'],
            signatureAlgorithm: $payload['signature_algorithm'],
            serial: $payload['serial'],
            sha256: $payload['sha256'],
            isCa: $payload['is_ca'],
            pem: $payload['pem'],
        );
    }

    /**
     * @return list<string>
     */
    private static function strings(mixed $values): array
    {
        return is_array($values) ? array_values(array_filter($values, is_string(...))) : [];
    }
}
