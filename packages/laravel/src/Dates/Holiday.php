<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Dates;

use DateTimeImmutable;

final readonly class Holiday
{
    /** @param  bool  $optional  Ponto facultativo, or a date that is not a day off by federal law. */
    public function __construct(
        public HolidayId $id,
        public DateTimeImmutable $date,
        public bool $optional,
    ) {}
}
