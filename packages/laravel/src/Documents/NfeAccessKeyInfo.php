<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

final readonly class NfeAccessKeyInfo
{
    /**
     * @param string $uf Issuer state, or `AN` for the national environment (code 91).
     * @param string $emission Emission type digit (1 = normal).
     */
    public function __construct(
        public string $uf,
        public string $year,
        public string $month,
        public string $cnpj,
        public bool $cnpjValid,
        public string $model,
        public int $series,
        public int $number,
        public string $emission,
    ) {}
}
