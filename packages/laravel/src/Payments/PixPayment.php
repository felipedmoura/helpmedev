<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

/** Fields of a static Pix charge. */
final readonly class PixPayment
{
    /**
     * @param string $key Pix key (CPF/CNPJ, e-mail, phone or random key), up to 77 characters.
     * @param string $name Receiver name; accents are removed, upper-cased, cut to 25 characters.
     * @param string $city Receiver city; cut to 15 characters.
     * @param string|null $amount Decimal with up to 2 places ("12.50" or "12,50"); null lets the payer choose.
     * @param string|null $txid Up to 25 letters or digits; null becomes "***" (no reconciliation id).
     * @param string|null $message Free text for the payer, cut to 40 characters.
     */
    public function __construct(
        public string $key,
        public string $name,
        public string $city,
        public ?string $amount = null,
        public ?string $txid = null,
        public ?string $message = null,
    ) {}
}
