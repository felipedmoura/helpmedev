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
 * Newly created public projects of a topic from the GitLab REST API (https://docs.gitlab.com/api/projects/), the
 * counterpart of the GitHub repository search. Unauthenticated access is limited to 500 requests per minute per IP.
 *
 * Config: `topic`, `created_within_days` (default 30), `min_stars` (default 3), `per_page` (default 30).
 */
final class GitlabProjectsConnector implements Connector
{
    private const string ENDPOINT = 'https://gitlab.com/api/v4/projects';

    public function type(): ConnectorType
    {
        return ConnectorType::GitlabProjects;
    }

    public static function configRules(): array
    {
        return [
            'topic' => ['required', 'string', 'regex:/^[a-z0-9][a-z0-9._-]{0,49}$/'],
            'created_within_days' => ['sometimes', 'integer', 'min:1', 'max:365'],
            'min_stars' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function allowedHosts(ContentSource $source): array
    {
        return ['gitlab.com'];
    }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $result = $http->get(self::ENDPOINT, [
            'topic' => (string) $source->config['topic'],
            'order_by' => 'created_at',
            'sort' => 'desc',
            'per_page' => (int) ($source->config['per_page'] ?? 30),
            'visibility' => 'public',
        ], accept: 'application/json');

        $since = CarbonImmutable::now()->subDays((int) ($source->config['created_within_days'] ?? 30));
        $minimum = (int) ($source->config['min_stars'] ?? 3);
        $items = [];
        $malformed = 0;

        foreach (Json::onlyObjects(Json::payload($result->body)) as $project) {
            $id = Json::int($project, 'id');
            $path = Json::string($project, 'path_with_namespace');
            $name = $path ?? Json::string($project, 'name_with_namespace');
            $url = Json::string($project, 'web_url');

            if ($id === null || $name === null || $url === null) {
                $malformed++;

                continue;
            }

            $created = Json::date(Json::string($project, 'created_at'));
            $stars = Json::int($project, 'star_count') ?? 0;

            if (($created !== null && $created->lessThan($since)) || $stars < $minimum || ($project['archived'] ?? false) === true) {
                continue;
            }

            $forks = Json::int($project, 'forks_count') ?? 0;

            $items[] = new DiscoveredItem(
                kind: ContentKind::Repository,
                externalId: (string) $id,
                // The path ("group/project") is how people name a project; the display name is a person's choice.
                title: $path === null ? str_replace(' / ', '/', $name) : $name,
                url: $url,
                summary: Json::string($project, 'description'),
                publishedAt: $created,
                tags: [...Json::strings($project, 'topics'), ...Json::strings($project, 'tag_list')],
                metrics: ['stars' => $stars, 'forks' => $forks],
                engagement: Engagement::blend([[$stars, 2000, 0.8], [$forks, 200, 0.2]]),
            );
        }

        return new FetchBatch($items, [], malformed: $malformed);
    }
}
