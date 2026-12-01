<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Security;

final readonly class CspDirective
{
    /** @param  list<string>  $values */
    public function __construct(public string $name, public array $values) {}
}
