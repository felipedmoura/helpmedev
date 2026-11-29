<?php

namespace App\Data\Br;

use App\Http\Requests\Br\CepRequest;

final readonly class CepData
{
    public function __construct(
        public string $cep,
    ) {}

    public static function fromRequest(CepRequest $request): self
    {
        return new self(cep: $request->cep);
    }

    public function fingerprint(): string
    {
        return hash('sha256', $this->cep);
    }
}
