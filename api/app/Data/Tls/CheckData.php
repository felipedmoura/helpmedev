<?php

namespace App\Data\Tls;

use App\Http\Requests\Tls\CheckRequest;

/**
 * Validated target of a TLS check.
 */
final readonly class CheckData
{
    public function __construct(
        public string $hostname,
        public int $port,
    ) {}

    public static function fromRequest(CheckRequest $request): self
    {
        return new self(
            hostname: $request->hostname,
            port: $request->integer('port', CheckRequest::DEFAULT_PORT),
        );
    }
}
