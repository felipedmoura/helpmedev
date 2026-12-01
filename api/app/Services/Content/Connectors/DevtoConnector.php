<?php

namespace App\Services\Content\Connectors;

use App\Data\Content\DiscoveredItem;
use App\Data\Content\FetchBatch;
use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentKind;
use App\Enums\Content\IngestionErrorCode;
use App\Exceptions\Content\SourceFailedException;
use App\Models\ContentSource;
use App\Services\Content\Connectors\Support\Engagement;
use App\Services\Content\Connectors\Support\Json;

/**
 * Dev.to (Forem) public articles API: the top articles of a few tags over a recent window. Needs no key.
 * https://developers.forem.com/api
 *
 * Config: `tags` (one request each), `top` (window in days: 1, 7, 30, 365; default 7), `per_page` (default 30),
 * `min_reactions` (default 20).
 */
final class DevtoConnector implements Connector
{
    private const string ENDPOINT = 'https://dev.to/api/articles';

    public function type(): ConnectorType
    {
        return ConnectorType::Devto;
    }

    public static function configRules(): array
    {
        return [
            'tags' => ['required', 'array', 'min:1', 'max:10'],
            'tags.*' => ['string', 'regex:/^[a-z0-9]{1,30}$/'],
            'top' => ['sometimes', 'integer', 'in:1,7,30,365'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'min_reactions' => ['sometimes', 'integer', 'min:0', 'max:100000'],
        ];
    }

    public function allowedHosts(ContentSource $source): array
    {
        return ['dev.to'];
    }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $minimum = (int) ($source->config['min_reactions'] ?? 20);
        $items = [];
        $malformed = 0;
        $failure = null;
        $succeeded = 0;

        foreach ((array) $source->config['tags'] as $tag) {
            // One tag failing must not hide the others; only a source where every request failed is a failure.
            try {
                $result = $http->get(self::ENDPOINT, [
                    'tag' => (string) $tag,
                    'top' => (int) ($source->config['top'] ?? 7),
                    'per_page' => (int) ($source->config['per_page'] ?? 30),
                ], accept: 'application/json');

                $articles = Json::onlyObjects(Json::payload($result->body));
            } catch (SourceFailedException $e) {
                $failure ??= $e;

                continue;
            }

            $succeeded++;

            foreach ($articles as $article) {
                $id = Json::int($article, 'id');
                $title = Json::string($article, 'title');
                $pageUrl = Json::string($article, 'url');

                if ($id === null || $title === null || $pageUrl === null) {
                    $malformed++;

                    continue;
                }

                $reactions = Json::int($article, 'public_reactions_count') ?? 0;

                if ($reactions < $minimum || isset($items[$id])) {
                    continue;
                }

                $user = Json::map($article, 'user');

                $items[$id] = new DiscoveredItem(
                    kind: ContentKind::Article,
                    externalId: (string) $id,
                    title: $title,
                    // Cross-posted articles point at the original; Dev.to is where this source saw it.
                    url: Json::string($article, 'canonical_url') ?? $pageUrl,
                    summary: Json::string($article, 'description'),
                    publishedAt: Json::date(Json::string($article, 'published_timestamp')),
                    author: Json::string($user, 'name'),
                    language: Json::string($article, 'language'),
                    tags: Json::strings($article, 'tag_list'),
                    metrics: ['reactions' => $reactions, 'comments' => Json::int($article, 'comments_count') ?? 0],
                    engagement: Engagement::blend([[$reactions, 300, 0.75], [Json::int($article, 'comments_count') ?? 0, 60, 0.25]]),
                    mentionUrl: $pageUrl,
                );
            }
        }

        if ($succeeded === 0) {
            throw $failure ?? new SourceFailedException(IngestionErrorCode::InvalidPayload);
        }

        return new FetchBatch(array_values($items), [], malformed: $malformed);
    }
}
