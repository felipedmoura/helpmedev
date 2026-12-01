<?php

namespace App\Services\Content\Connectors;

use App\Data\Content\DiscoveredItem;
use App\Data\Content\FetchBatch;
use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentKind;
use App\Models\ContentSource;
use App\Services\Content\Connectors\Support\Json;
use App\Services\Content\Connectors\Support\PlainMarkdown;

/**
 * Reviewed security advisories from the GitHub Advisory Database
 * (https://docs.github.com/en/rest/security-advisories/global-advisories), which aggregates the ecosystem
 * advisories (npm, Composer, PyPI, Go, RubyGems, Maven, NuGet, Rust...) and OSV-compatible CVE data.
 *
 * Uses the ETag the API returns, so an unchanged list costs no rate limit. Unauthenticated: 60 requests per hour.
 *
 * Config: `severities` (default high and critical), `per_page` (default 50).
 */
final class GithubAdvisoriesConnector implements Connector
{
    private const string ENDPOINT = 'https://api.github.com/advisories';

    /** Severity as a number, for engagement and for the metrics the web UI shows. */
    private const array SEVERITY = ['low' => 1, 'medium' => 2, 'high' => 3, 'critical' => 4];

    public function type(): ConnectorType
    {
        return ConnectorType::GithubAdvisories;
    }

    public static function configRules(): array
    {
        return [
            'severities' => ['sometimes', 'array', 'min:1'],
            'severities.*' => ['string', 'in:low,medium,high,critical'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function allowedHosts(ContentSource $source): array
    {
        return ['api.github.com'];
    }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $cursor = $source->cursor;
        $token = config('helpmedev.content.credentials.github_token');

        $result = $http->get(self::ENDPOINT, [
            'type' => 'reviewed',
            'sort' => 'published',
            'direction' => 'desc',
            'per_page' => (int) ($source->config['per_page'] ?? 50),
        ],
            accept: 'application/vnd.github+json',
            authorization: is_string($token) ? "Bearer {$token}" : null,
            etag: is_string($cursor['etag'] ?? null) ? $cursor['etag'] : null,
        );

        if ($result->isNotModified()) {
            return FetchBatch::notModified($cursor);
        }

        /** @var list<string> $wanted */
        $wanted = array_values(array_filter((array) ($source->config['severities'] ?? ['high', 'critical']), is_string(...)));
        $items = [];
        $malformed = 0;

        foreach (Json::onlyObjects(Json::payload($result->body)) as $advisory) {
            $id = Json::string($advisory, 'ghsa_id');
            $title = Json::string($advisory, 'summary');
            $url = Json::string($advisory, 'html_url');
            $severity = Json::string($advisory, 'severity');

            if ($id === null || $title === null || $url === null) {
                $malformed++;

                continue;
            }

            // Withdrawn advisories were retracted by their authors: not something to show.
            if (Json::string($advisory, 'withdrawn_at') !== null || $severity === null || !in_array($severity, $wanted, true)) {
                continue;
            }

            $packages = [];

            foreach (Json::objects($advisory, 'vulnerabilities') as $vulnerability) {
                $package = Json::map($vulnerability, 'package');

                foreach (['ecosystem', 'name'] as $field) {
                    if (($value = Json::string($package, $field)) !== null) {
                        $packages[] = $value;
                    }
                }
            }

            $rank = self::SEVERITY[$severity] ?? 0;
            $description = Json::string($advisory, 'description');

            $items[] = new DiscoveredItem(
                kind: ContentKind::Advisory,
                externalId: $id,
                title: $title,
                url: $url,
                summary: $description === null ? null : PlainMarkdown::strip($description),
                publishedAt: Json::date(Json::string($advisory, 'published_at')),
                tags: array_values(array_unique([...$packages, ...Json::strings($advisory, 'cwes')])),
                metrics: ['severity' => $rank],
                engagement: $rank / 4,
            );
        }

        return new FetchBatch($items, array_filter(['etag' => $result->etag]), malformed: $malformed);
    }
}
