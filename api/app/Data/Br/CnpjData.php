<?php

namespace App\Data\Br;

use App\Http\Requests\Br\CnpjRequest;

final readonly class CnpjData
{
    public function __construct(
        public string $cnpj,
    ) {}

    public static function fromRequest(CnpjRequest $request): self
    {
        return new self(cnpj: $request->cnpj);
    }

    public function fingerprint(): string
    {
        return hash('sha256', $this->cnpj);
    }
}
