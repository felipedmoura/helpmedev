<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

final readonly class ReverseName
{
    /** @param  bool  $confirmed  The name resolves back to the same address (forward-confirmed). */
    public function __construct(public string $name, public bool $confirmed) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self((string) $data['name'], (bool) $data['confirmed']);
    }
}
