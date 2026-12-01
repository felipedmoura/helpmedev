<?php

namespace App\Data\Content;

use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentSort;
use App\Enums\Content\ContentTopic;
use App\Http\Requests\Content\SearchRequest;
use Carbon\CarbonImmutable;

final readonly class SearchData
{
    public const int DEFAULT_PER_PAGE = 20;

    /** Longest look-back accepted; items are archived long before that. */
    private const int MAX_HOURS = 24 * 365;

    /**
     * @param list<ContentTopic> $topics Items about at least one of them.
     */
    public function __construct(
        public array $topics,
        public ?ContentKind $kind,
        public ?string $technology,
        public ?string $source,
        public ?string $query,
        public ?CarbonImmutable $since,
        public ContentSort $sort,
        public int $page = 1,
        public int $perPage = self::DEFAULT_PER_PAGE,
    ) {}

    public static function fromRequest(SearchRequest $request): self
    {
        $query = $request->validated('q');
        $query = is_string($query) && trim($query) !== '' ? trim($query) : null;
        $sort = ContentSort::tryFrom((string) $request->validated('sort'));

        return new self(
            topics: array_values(array_filter(array_map(
                static fn (mixed $topic): ?ContentTopic => ContentTopic::tryFrom((string) $topic),
                (array) $request->validated('topic', []),
            ))),
            kind: ContentKind::tryFrom((string) $request->validated('kind')),
            technology: is_string($request->validated('technology')) ? $request->validated('technology') : null,
            source: is_string($request->validated('source')) ? $request->validated('source') : null,
            query: $query,
            since: self::window($request->validated('since')),
            // Relevance needs something to be relevant to; with a term it is the natural default.
            sort: match (true) {
                $sort === ContentSort::Relevance && $query === null => ContentSort::Recent,
                $sort !== null => $sort,
                $query !== null => ContentSort::Relevance,
                default => ContentSort::Recent,
            },
            page: (int) ($request->validated('page') ?? 1),
            perPage: (int) ($request->validated('per_page') ?? self::DEFAULT_PER_PAGE),
        );
    }

    private static function window(mixed $value): ?CarbonImmutable
    {
        if (!is_string($value) || preg_match('/^(\d+)([hd])$/', $value, $match) !== 1) {
            return null;
        }

        $hours = min(self::MAX_HOURS, (int) $match[1] * ($match[2] === 'd' ? 24 : 1));

        return CarbonImmutable::now()->subHours($hours);
    }
}
