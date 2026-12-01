<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Analysis;

/** One observation about a record or header. `code` is stable and language-neutral (e.g. `spf_softfail`). */
final readonly class Finding
{
    /** @param  array<string, string|int|float>  $params  Values to put in a message about the finding (e.g. the lookup count). */
    public function __construct(
        public string $code,
        public Level $level,
        public array $params = [],
    ) {}
}
