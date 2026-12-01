<?php

namespace App\Data\Content;

/**
 * The outcome of one connector fetch.
 */
final readonly class FetchBatch
{
    /**
     * @param list<DiscoveredItem> $items
     * @param array<string, mixed> $cursor State to store for the next run (ETag, last seen date...).
     * @param int $malformed Entries of the payload the connector could not use.
     */
    public function __construct(
        public array $items,
        public array $cursor,
        public bool $notModified = false,
        public int $malformed = 0,
    ) {}

    /**
     * @param array<string, mixed> $cursor
     */
    public static function notModified(array $cursor): self
    {
        return new self([], $cursor, notModified: true);
    }
}
