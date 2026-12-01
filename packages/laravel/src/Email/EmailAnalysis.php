<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Email;

use HelpMeDev\Laravel\Analysis\Finding;

final readonly class EmailAnalysis
{
    /**
     * @param string|null $record The record that was analyzed, null when none was found.
     * @param list<Finding> $findings
     */
    public function __construct(public ?string $record, public array $findings) {}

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
