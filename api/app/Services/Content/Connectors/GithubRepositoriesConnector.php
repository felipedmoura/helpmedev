<?php

namespace App\Services\Content\Connectors;

use App\Data\Content\DiscoveredItem;
use App\Data\Content\FetchBatch;
use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentKind;
use App\Models\ContentSource;
use App\Services\Content\Connectors\Support\Engagement;
use App\Services\Content\Connectors\Support\Json;
use Carbon\CarbonImmutable;

/**
 * Newly created, fast-rising repositories from GitHub's repository search API
 * (https://docs.github.com/en/rest/search/search#search-repositories).
 *
 * Without a token the search API allows 10 requests per minute and each source makes one, so the default interval
 * is long. `GITHUB_TOKEN` (optional, never sent to the browser) raises the limit.
 *
 * Config: `query` (search qualifiers such as `topic:mcp`), `created_within_days` (default 30), `min_stars`
 * (default 25), `per_page` (default 30).
 */
final class GithubRepositoriesConnector implements Connector
{
    private const string ENDPOINT = 'https://api.github.com/search/repositories';

    public function type(): ConnectorType
    {
        return ConnectorType::GithubRepositories;
    }

    public static function configRules(): array
    {
        return [
            'query' => ['required', 'string', 'min:2', 'max:200', 'regex:/^[A-Za-z0-9 :_.\/+\-"=<>]+$/'],
            'created_within_days' => ['sometimes', 'integer', 'min:1', 'max:365'],
            'min_stars' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function allowedHosts(ContentSource $source): array
    {
        return ['api.github.com'];
    }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $since = CarbonImmutable::now()->subDays((int) ($source->config['created_within_days'] ?? 30))->format('Y-m-d');
        $query = sprintf('%s created:>=%s stars:>=%d fork:false archived:false', $source->config['query'], $since, (int) ($source->config['min_stars'] ?? 25));
        $token = config('helpmedev.content.credentials.github_token');

        $result = $http->get(self::ENDPOINT, [
            'q' => $query,
            'sort' => 'stars',
            'order' => 'desc',
            'per_page' => (int) ($source->config['per_page'] ?? 30),
        ], accept: 'application/vnd.github+json', authorization: is_string($token) ? "Bearer {$token}" : null);

        $items = [];
        $malformed = 0;

        foreach (Json::objects(Json::payload($result->body), 'items') as $repository) {
            $id = Json::int($repository, 'id');
            $name = Json::string($repository, 'full_name');
            $url = Json::string($repository, 'html_url');

            if ($id === null || $name === null || $url === null) {
                $malformed++;

                continue;
            }

            $stars = Json::int($repository, 'stargazers_count') ?? 0;
            $forks = Json::int($repository, 'forks_count') ?? 0;
            $language = Json::string($repository, 'language');

            $items[] = new DiscoveredItem(
                kind: ContentKind::Repository,
                externalId: (string) $id,
                title: $name,
                url: $url,
                summary: Json::string($repository, 'description'),
                publishedAt: Json::date(Json::string($repository, 'created_at')),
                author: Json::string(Json::map($repository, 'owner'), 'login'),
                tags: [...Json::strings($repository, 'topics'), ...($language === null ? [] : [$language])],
                metrics: ['stars' => $stars, 'forks' => $forks],
                engagement: Engagement::blend([[$stars, 10000, 0.8], [$forks, 1000, 0.2]]),
            );
        }

        return new FetchBatch($items, [], malformed: $malformed);
    }
}
