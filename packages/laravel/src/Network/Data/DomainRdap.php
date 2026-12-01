<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

use DateTimeImmutable;
use HelpMeDev\Laravel\Network\Enums\LookupOutcome;

/** Public registration data of a domain (RDAP). Contact entities are never returned. */
final readonly class DomainRdap
{
    /**
     * @param list<string> $status EPP status values as reported.
     * @param list<string> $nameservers
     * @param bool|null $dnssec Null when the registry does not say.
     */
    public function __construct(
        public LookupOutcome $outcome,
        public string $domain,
        public bool $cached,
        public ?string $registrar,
        public array $status,
        public ?DateTimeImmutable $registeredAt,
        public ?DateTimeImmutable $expiresAt,
        public ?DateTimeImmutable $updatedAt,
        public array $nameservers,
        public ?bool $dnssec,
        public ?string $source,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        $date = fn (string $key): ?DateTimeImmutable => isset($data[$key]) ? new DateTimeImmutable($data[$key]) : null;

        return new self(
            LookupOutcome::from($data['outcome']),
            (string) $data['domain'],
            (bool) $data['cached'],
            $data['registrar'] ?? null,
            array_values($data['status'] ?? []),
            $date('registered_at'),
            $date('expires_at'),
            $date('updated_at'),
            array_values($data['nameservers'] ?? []),
            isset($data['dnssec']) ? (bool) $data['dnssec'] : null,
            $data['source'] ?? null,
        );
    }

    public function isRegistered(): bool
    {
        return $this->outcome === LookupOutcome::Found;
    }
}
