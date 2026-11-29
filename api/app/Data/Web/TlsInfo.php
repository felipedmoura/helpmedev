<?php

namespace App\Data\Web;

use UnexpectedValueException;

final readonly class TlsInfo
{
    /**
     * @param list<string> $dnsNames
     */
    public function __construct(
        public string $version,
        public string $cipherSuite,
        public bool $trusted,
        public ?string $verifyError,
        public string $subject,
        public string $issuer,
        public string $notBefore,
        public string $notAfter,
        public int $daysLeft,
        public array $dnsNames,
        public string $keyType,
        public string $signatureAlgorithm,
        public string $serial,
        public string $sha256,
        public int $chainLength,
    ) {}

    /**
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException
     */
    public static function fromNetkit(array $payload): self
    {
        $strings = ['version', 'cipher_suite', 'subject', 'issuer', 'not_before', 'not_after', 'key_type', 'signature_algorithm', 'serial', 'sha256'];

        foreach ($strings as $key) {
            if (!is_string($payload[$key] ?? null)) {
                throw new UnexpectedValueException("Malformed netkit TLS payload: {$key}.");
            }
        }

        if (!is_bool($payload['trusted'] ?? null) || !is_int($payload['days_left'] ?? null) || !is_int($payload['chain_length'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit TLS payload.');
        }

        $names = is_array($payload['dns_names'] ?? null) ? $payload['dns_names'] : [];

        return new self(
            version: $payload['version'],
            cipherSuite: $payload['cipher_suite'],
            trusted: $payload['trusted'],
            verifyError: is_string($payload['verify_error'] ?? null) ? $payload['verify_error'] : null,
            subject: $payload['subject'],
            issuer: $payload['issuer'],
            notBefore: $payload['not_before'],
            notAfter: $payload['not_after'],
            daysLeft: $payload['days_left'],
            dnsNames: array_values(array_filter($names, is_string(...))),
            keyType: $payload['key_type'],
            signatureAlgorithm: $payload['signature_algorithm'],
            serial: $payload['serial'],
            sha256: $payload['sha256'],
            chainLength: $payload['chain_length'],
        );
    }
}
