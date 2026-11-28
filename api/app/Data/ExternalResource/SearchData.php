<?php

namespace App\Data\ExternalResource;

use App\Enums\ExternalResource\ResourceKind;
use App\Enums\ExternalResource\ResourceSection;
use App\Enums\Locale;
use App\Http\Requests\ExternalResource\SearchRequest;
use Illuminate\Support\Facades\App;

final readonly class SearchData
{
    public const int DEFAULT_PER_PAGE = 24;

    public function __construct(
        public ?ResourceSection $section,
        public ?ResourceKind $kind,
        public ?string $tag,
        public ?string $query,
        public Locale $locale,
        public int $page = 1,
        public int $perPage = self::DEFAULT_PER_PAGE,
    ) {}

    public static function fromRequest(SearchRequest $request): self
    {
        $query = $request->validated('q');
        $tag = $request->validated('tag');

        return new self(
            section: ResourceSection::tryFrom((string) $request->validated('section')),
            kind: ResourceKind::tryFrom((string) $request->validated('kind')),
            tag: is_string($tag) ? mb_strtolower($tag) : null,
            query: is_string($query) && trim($query) !== '' ? trim($query) : null,
            locale: Locale::tryFrom(App::getLocale()) ?? Locale::fallback(),
            page: (int) ($request->validated('page') ?? 1),
            perPage: (int) ($request->validated('per_page') ?? self::DEFAULT_PER_PAGE),
        );
    }
}
