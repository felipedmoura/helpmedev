<?php

namespace App\Data\Domain;

use App\Http\Requests\Domain\RdapRequest;

final readonly class RdapData
{
    public function __construct(
        public string $hostname,
    ) {}

    public static function fromRequest(RdapRequest $request): self
    {
        return new self(hostname: $request->hostname);
    }

    public function fingerprint(): string
    {
        return hash('sha256', $this->hostname);
    }
}
