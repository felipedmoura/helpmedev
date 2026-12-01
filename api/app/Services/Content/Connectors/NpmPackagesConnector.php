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
 * Packages from the npm registry's public search API (https://github.com/npm/registry/blob/main/docs/REGISTRY-API.md),
 * for a search such as `keywords:mcp`. Needs no key. The date is that of the latest release, which is what makes a
 * package worth seeing again; downloads are what the registry reports.
 *
 * Config: `text` (search text, registry syntax), `size` (default 20), `min_weekly_downloads` (default 1000).
 */
final class NpmPackagesConnector implements Connector
{
    private const string ENDPOINT = 'https://registry.npmjs.org/-/v1/search';

    public function type(): ConnectorType
    {
        return ConnectorType::NpmPackages;
    }

    public static function configRules(): array
    {
        return [
            'text' => ['required', 'string', 'min:2', 'max:100', 'regex:/^[A-Za-z0-9 :_.\/@+\-]+$/'],
            'size' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'min_weekly_downloads' => ['sometimes', 'integer', 'min:0', 'max:1000000000'],
        ];
    }

    public function allowedHosts(ContentSource $source): array
    {
        return ['registry.npmjs.org'];
    }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $result = $http->get(self::ENDPOINT, [
            'text' => (string) $source->config['text'],
            'size' => (int) ($source->config['size'] ?? 20),
            // Ranked by what people use, not by how well the name matches.
            'quality' => '0.0',
            'popularity' => '1.0',
            'maintenance' => '0.0',
        ], accept: 'application/json');

        $minimum = (int) ($source->config['min_weekly_downloads'] ?? 1000);
        $items = [];
        $malformed = 0;

        foreach (Json::objects(Json::payload($result->body), 'objects') as $object) {
            $package = Json::map($object, 'package');
            $name = Json::string($package, 'name');
            $url = Json::string(Json::map($package, 'links'), 'npm');

            if ($name === null || $url === null) {
                $malformed++;

                continue;
            }

            $downloads = Json::map($object, 'downloads');
            $weekly = Json::int($downloads, 'weekly') ?? 0;

            if ($weekly < $minimum) {
                continue;
            }

            $version = Json::string($package, 'version');

            $items[] = new DiscoveredItem(
                kind: ContentKind::Package,
                externalId: $name,
                title: $version === null ? $name : "{$name} {$version}",
                url: $url,
                summary: Json::string($package, 'description'),
                publishedAt: Json::date(Json::string($package, 'date')),
                tags: Json::strings($package, 'keywords'),
                metrics: ['weekly_downloads' => $weekly, 'monthly_downloads' => Json::int($downloads, 'monthly') ?? 0],
                engagement: Engagement::scale($weekly, 5_000_000),
            );
        }

        return new FetchBatch($items, [], malformed: $malformed);
    }
}
