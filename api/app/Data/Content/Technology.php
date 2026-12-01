<?php

namespace App\Data\Content;

use App\Enums\Content\ContentTopic;

/**
 * A technology of the taxonomy: what it is called, the topics it belongs to and the technologies it builds on
 * (Laravel → PHP). These relations feed classification now and the knowledge graph later.
 */
final readonly class Technology
{
    /**
     * @param list<string> $aliases Lowercase spellings that identify it in text.
     * @param list<ContentTopic> $topics
     * @param list<string> $parents Ids of the technologies it builds on.
     */
    public function __construct(
        public string $id,
        public string $name,
        public array $aliases,
        public array $topics,
        public array $parents = [],
    ) {}
}
