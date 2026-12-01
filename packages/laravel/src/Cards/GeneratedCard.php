<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Cards;

/** A synthetic card for tests: it passes Luhn but belongs to nobody. */
final readonly class GeneratedCard
{
    /** @param  string  $expiry  `MM/YY`, one to six years ahead. */
    public function __construct(
        public CardBrand $brand,
        public string $number,
        public string $expiry,
        public string $cvv,
    ) {}
}
