<?php

namespace App\Data\Dns;

use App\Http\Requests\Dns\ReverseRequest;

final readonly class ReverseData
{
    public function __construct(
        public string $ip,
    ) {}

    public static function fromRequest(ReverseRequest $request): self
    {
        return new self(ip: $request->ip);
    }

    public function fingerprint(): string
    {
        return hash('sha256', $this->ip);
    }
}
