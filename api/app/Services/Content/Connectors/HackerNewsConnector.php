<?php

namespace App\Services\Content\Connectors;

use App\Data\Content\DiscoveredItem;
use App\Data\Content\FetchBatch;
use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentKind;
use App\Models\ContentSource;
use App\Services\Content\Connectors\Support\Engagement;
use App\Services\Content\Connectors\Support\Json;

/**
 * Hacker News through the public Algolia search API (https://hn.algolia.com/api): the current front page, filtered
 * by points. Stories link to the article; the discussion is the mention.
 *
 * Config: `tags` (Algolia tag filter, default `front_page`), `min_points` (default 100), `hits` (default 50).
 */
final class HackerNewsConnector implements Connector
{
    private const string ENDPOINT = 'https://hn.algolia.com/api/v1/search';

    private const string ITEM_URL = 'https://news.ycombinator.com/item?id=';

    public function type(): ConnectorType
    {
        return ConnectorType::HackerNews;
    }

    public static function configRules(): array
    {
        return [
            'tags' => ['sometimes', 'string', 'regex:/^[a-z0-9_,()-]{1,80}$/'],
            'min_points' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'hits' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function allowedHosts(ContentSource $source): array
    {
        return ['hn.algolia.com'];
    }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $result = $http->get(self::ENDPOINT, [
            'tags' => (string) ($source->config['tags'] ?? 'front_page'),
            'hitsPerPage' => (int) ($source->config['hits'] ?? 50),
        ], accept: 'application/json');

        $minimum = (int) ($source->config['min_points'] ?? 100);
        $items = [];
        $malformed = 0;

        foreach (Json::objects(Json::payload($result->body), 'hits') as $hit) {
            $id = Json::string($hit, 'objectID');
            $title = Json::string($hit, 'title');
            $points = Json::int($hit, 'points') ?? 0;

            if ($id === null || $title === null) {
                $malformed++;

                continue;
            }

            if ($points < $minimum) {
                continue;
            }

            $comments = Json::int($hit, 'num_comments') ?? 0;
            $discussion = self::ITEM_URL.$id;
            $url = Json::string($hit, 'url');

            $items[] = new DiscoveredItem(
                kind: $url === null ? ContentKind::Discussion : ContentKind::Article,
                externalId: $id,
                title: $title,
                url: $url ?? $discussion,
                publishedAt: Json::date(Json::string($hit, 'created_at')),
                author: Json::string($hit, 'author'),
                metrics: ['points' => $points, 'comments' => $comments],
                engagement: Engagement::blend([[$points, 1500, 0.7], [$comments, 500, 0.3]]),
                mentionUrl: $discussion,
            );
        }

        return new FetchBatch($items, [], malformed: $malformed);
    }
}
