<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Security;

use HelpMeDev\Laravel\Analysis\Finding;

final readonly class CspAnalysis
{
    /**
     * @param list<CspDirective> $directives In the order of the header, duplicates included.
     * @param list<Finding> $findings
     */
    public function __construct(public array $directives, public array $findings) {}

    public function has(string $code): bool
    {
        foreach ($this->findings as $finding) {
            if ($finding->code === $code) {
                return true;
            }
        }

        return false;
    }
}
