<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Banking;

final readonly class BankAccountNumber
{
    /** @param  string|null  $agencyDigit  Null for banks without an agency check digit. */
    public function __construct(
        public Bank $bank,
        public string $agency,
        public ?string $agencyDigit,
        public string $account,
        public string $accountDigit,
    ) {}

    /** `0000-0 / 00000000-0`, or `0000 / 00000-0` without an agency digit. */
    public function format(): string
    {
        $agency = $this->agencyDigit !== null ? "{$this->agency}-{$this->agencyDigit}" : $this->agency;

        return "{$agency} / {$this->account}-{$this->accountDigit}";
    }
}
