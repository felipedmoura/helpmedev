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
 * The Hugging Face Hub's public API (https://huggingface.co/docs/hub/api): trending models, or the daily curated
 * papers (research with the authors' abstracts, chosen by the community rather than every arXiv submission).
 *
 * Config: `feed` (`models` or `papers`), `limit` (default 20).
 */
final class HuggingFaceConnector implements Connector
{
    private const string MODELS = 'https://huggingface.co/api/models';

    private const string PAPERS = 'https://huggingface.co/api/daily_papers';

    public function type(): ConnectorType
    {
        return ConnectorType::HuggingFace;
    }

    public static function configRules(): array
    {
        return [
            'feed' => ['required', 'string', 'in:models,papers'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function allowedHosts(ContentSource $source): array
    {
        return ['huggingface.co'];
    }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $limit = (int) ($source->config['limit'] ?? 20);

        if (($source->config['feed'] ?? null) === 'papers') {
            $result = $http->get(self::PAPERS, ['limit' => $limit], accept: 'application/json');

            return $this->papers(Json::onlyObjects(Json::payload($result->body)));
        }

        $result = $http->get(self::MODELS, ['sort' => 'trendingScore', 'limit' => $limit], accept: 'application/json');

        return $this->models(Json::onlyObjects(Json::payload($result->body)));
    }

    /**
     * @param list<array<array-key, mixed>> $models
     */
    private function models(array $models): FetchBatch
    {
        $items = [];
        $malformed = 0;

        foreach ($models as $model) {
            $id = Json::string($model, 'id');

            // Gated or private repositories are not something to link to.
            if ($id === null) {
                $malformed++;

                continue;
            }

            if (($model['private'] ?? false) === true) {
                continue;
            }

            $likes = Json::int($model, 'likes') ?? 0;
            $downloads = Json::int($model, 'downloads') ?? 0;

            $items[] = new DiscoveredItem(
                kind: ContentKind::Model,
                externalId: $id,
                title: $id,
                url: 'https://huggingface.co/'.$id,
                publishedAt: Json::date(Json::string($model, 'createdAt')),
                author: str_contains($id, '/') ? explode('/', $id, 2)[0] : null,
                // Plain tags only: "region:us" and "license:..." are metadata, not vocabulary.
                tags: array_values(array_filter([
                    Json::string($model, 'pipeline_tag'),
                    Json::string($model, 'library_name'),
                    ...array_filter(Json::strings($model, 'tags'), static fn (string $tag): bool => !str_contains($tag, ':')),
                ])),
                metrics: ['likes' => $likes, 'downloads' => $downloads],
                engagement: Engagement::blend([[$likes, 5000, 0.6], [$downloads, 5000000, 0.4]]),
            );
        }

        return new FetchBatch($items, [], malformed: $malformed);
    }

    /**
     * @param list<array<array-key, mixed>> $entries
     */
    private function papers(array $entries): FetchBatch
    {
        $items = [];
        $malformed = 0;

        foreach ($entries as $entry) {
            $paper = Json::map($entry, 'paper');
            $id = Json::string($paper, 'id');
            $title = Json::string($paper, 'title');

            if ($id === null || $title === null) {
                $malformed++;

                continue;
            }

            $upvotes = Json::int($paper, 'upvotes') ?? 0;
            $comments = Json::int($entry, 'numComments') ?? 0;
            $names = array_values(array_filter(array_map(
                static fn (array $author): ?string => Json::string($author, 'name'),
                Json::objects($paper, 'authors'),
            )));

            $items[] = new DiscoveredItem(
                kind: ContentKind::Paper,
                externalId: $id,
                title: $title,
                url: 'https://huggingface.co/papers/'.$id,
                summary: Json::string($paper, 'summary'),
                publishedAt: Json::date(Json::string($paper, 'publishedAt')),
                author: $names === [] ? null : implode(', ', array_slice($names, 0, 3)),
                tags: Json::strings($paper, 'ai_keywords'),
                metrics: ['upvotes' => $upvotes, 'comments' => $comments],
                engagement: Engagement::blend([[$upvotes, 200, 0.8], [$comments, 30, 0.2]]),
            );
        }

        return new FetchBatch($items, [], malformed: $malformed);
    }
}
