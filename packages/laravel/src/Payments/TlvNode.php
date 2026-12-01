<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

/** One id-length-value field of an EMV payload. */
final readonly class TlvNode
{
    /** @param  list<TlvNode>|null  $children  Parsed inner fields of the nested ids (26 to 51, 62, 80). */
    public function __construct(
        public string $id,
        public string $value,
        public ?array $children = null,
    ) {}

    public function child(string $id): ?string
    {
        foreach ($this->children ?? [] as $child) {
            if ($child->id === $id) {
                return $child->value;
            }
        }

        return null;
    }
}
