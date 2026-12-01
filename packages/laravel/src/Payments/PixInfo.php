<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

/** What a Pix "copia e cola" payload says. Fields the payload omits are null. */
final readonly class PixInfo
{
    /**
     * @param bool $crcValid The CRC-16 matches the payload (a corrupted or edited code fails).
     * @param bool $dynamic Points to a payment URL (dynamic QR) instead of carrying a key.
     * @param list<TlvNode> $fields Every top-level field, with nested ones parsed.
     */
    public function __construct(
        public bool $crcValid,
        public bool $dynamic,
        public ?string $key,
        public ?string $url,
        public ?string $message,
        public ?string $name,
        public ?string $city,
        public ?string $amount,
        public ?string $currency,
        public ?string $txid,
        public array $fields,
    ) {}
}
