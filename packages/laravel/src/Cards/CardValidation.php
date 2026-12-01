<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Cards;

final readonly class CardValidation
{
    /**
     * @param bool $valid Luhn passed and the length is the one the brand uses.
     * @param CardBrand|null $brand Null when no known brand matches the prefix.
     */
    public function __construct(public bool $valid, public ?CardBrand $brand, public bool $lengthOk) {}
}
