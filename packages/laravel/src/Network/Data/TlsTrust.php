<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

final readonly class TlsTrust
{
    /** @param string|null $verifyError expired, not_yet_valid, unknown_authority, hostname_mismatch, incompatible_usage or invalid. */
    public function __construct(
        public bool $trusted,
        public bool $hostnameMatches,
        public ?string $verifyError,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self((bool) $data['trusted'], (bool) $data['hostname_matches'], isset($data['verify_error']) ? (string) $data['verify_error'] : null);
    }
}
