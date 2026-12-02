<?php

namespace App\Data\Tls;

final readonly class Protocol
{
    public function __construct(
        public string $name,
        public bool $supported,
    ) {}
}
