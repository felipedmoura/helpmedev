<?php

namespace App\Data\Domain;

use UnexpectedValueException;

final readonly class RdapResult
{
    public const string FOUND = 'found';

    public const string NOT_REGISTERED = 'not_registered';

    public const string UNSUPPORTED_TLD = 'unsupported_tld';

    /**
     * @param list<string> $status
     * @param list<string> $nameservers
     */
    public function __construct(
        public string $outcome,
        public string $domain,
        public ?string $registrar,
        public array $status,
        public ?string $registeredAt,
        public ?string $expiresAt,
        public ?string $updatedAt,
        public array $nameservers,
        public ?bool $dnssec,
        public ?string $source,
        public bool $cached = false,
    ) {}

    public static function withoutRecord(string $outcome, string $domain): self
    {
        return new self($outcome, $domain, null, [], null, null, null, [], null, null);
    }

    /**
     * @param array<array-key, mixed> $payload netkit /v1/rdap/domain body
     *
     * @throws UnexpectedValueException
     */
    public static function fromNetkit(array $payload): self
    {
        if (!is_string($payload['domain'] ?? null) || !is_array($payload['status'] ?? null) || !is_array($payload['nameservers'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit RDAP payload.');
        }

        $text = static fn (string $key): ?string => is_string($payload[$key] ?? null) && $payload[$key] !== '' ? $payload[$key] : null;
        $list = static fn (array $values): array => array_values(array_filter($values, is_string(...)));

        return new self(
            outcome: self::FOUND,
            domain: $payload['domain'],
            registrar: $text('registrar'),
            status: $list($payload['status']),
            registeredAt: $text('registered_at'),
            expiresAt: $text('expires_at'),
            updatedAt: $text('updated_at'),
            nameservers: $list($payload['nameservers']),
            dnssec: is_bool($payload['dnssec'] ?? null) ? $payload['dnssec'] : null,
            source: $text('source'),
        );
    }

    public function asCached(): self
    {
        return new self(
            $this->outcome, $this->domain, $this->registrar, $this->status, $this->registeredAt, $this->expiresAt,
            $this->updatedAt, $this->nameservers, $this->dnssec, $this->source, cached: true,
        );
    }
}
