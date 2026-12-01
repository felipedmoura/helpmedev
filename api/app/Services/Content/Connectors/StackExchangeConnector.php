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
use Carbon\CarbonImmutable;

/**
 * Highly voted recent questions from the Stack Exchange API 2.3 (https://api.stackexchange.com/docs).
 *
 * Unauthenticated apps get 300 requests per day per IP and the API asks clients to honor its `backoff` field: both
 * are respected (one request per tag, long interval, `backoff` becomes a rate-limit failure). `STACK_EXCHANGE_KEY`
 * (optional) raises the quota to 10,000. Content is licensed CC BY-SA, which is why items always link to the source.
 *
 * Config: `site` (default stackoverflow), `tags` (one request each), `days` (default 7), `min_score` (default 5),
 * `page_size` (default 30).
 */
final class StackExchangeConnector implements Connector
{
    private const string ENDPOINT = 'https://api.stackexchange.com/2.3/questions';

    public function type(): ConnectorType
    {
        return ConnectorType::StackExchange;
    }

    public static function configRules(): array
    {
        return [
            'site' => ['sometimes', 'string', 'regex:/^[a-z0-9.]{3,40}$/'],
            'tags' => ['required', 'array', 'min:1', 'max:10'],
            'tags.*' => ['string', 'regex:/^[a-z0-9.#+-]{1,35}$/'],
            'days' => ['sometimes', 'integer', 'min:1', 'max:90'],
            'min_score' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'page_size' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function allowedHosts(ContentSource $source): array
    {
        return ['api.stackexchange.com'];
    }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $key = config('helpmedev.content.credentials.stack_exchange_key');
        $from = CarbonImmutable::now()->subDays((int) ($source->config['days'] ?? 7))->getTimestamp();
        $minimum = (int) ($source->config['min_score'] ?? 5);

        $items = [];
        $malformed = 0;
        $failure = null;
        $succeeded = 0;

        foreach ((array) $source->config['tags'] as $tag) {
            try {
                $result = $http->get(self::ENDPOINT, array_filter([
                    'site' => (string) ($source->config['site'] ?? 'stackoverflow'),
                    'tagged' => (string) $tag,
                    'sort' => 'votes',
                    'order' => 'desc',
                    'fromdate' => $from,
                    'pagesize' => (int) ($source->config['page_size'] ?? 30),
                    'key' => is_string($key) ? $key : null,
                ], static fn (mixed $value): bool => $value !== null), accept: 'application/json');

                $payload = Json::payload($result->body);

                // The API asks clients to wait this many seconds before the next request, in the body, not a header.
                if (($wait = Json::int($payload, 'backoff')) !== null) {
                    throw new SourceFailedException(IngestionErrorCode::RateLimited, $wait);
                }
            } catch (SourceFailedException $e) {
                if ($e->errorCode === IngestionErrorCode::RateLimited) {
                    throw $e;
                }

                $failure ??= $e;

                continue;
            }

            $succeeded++;

            foreach (Json::objects($payload, 'items') as $question) {
                $id = Json::int($question, 'question_id');
                $title = Json::string($question, 'title');
                $url = Json::string($question, 'link');

                if ($id === null || $title === null || $url === null) {
                    $malformed++;

                    continue;
                }

                $score = Json::int($question, 'score') ?? 0;

                if ($score < $minimum || isset($items[$id])) {
                    continue;
                }

                $views = Json::int($question, 'view_count') ?? 0;
                $answers = Json::int($question, 'answer_count') ?? 0;

                $items[$id] = new DiscoveredItem(
                    kind: ContentKind::Question,
                    externalId: (string) $id,
                    title: $title,
                    url: $url,
                    publishedAt: Json::timestamp(Json::int($question, 'creation_date')),
                    author: Json::string(Json::map($question, 'owner'), 'display_name'),
                    tags: Json::strings($question, 'tags'),
                    metrics: ['score' => $score, 'answers' => $answers, 'views' => $views],
                    engagement: Engagement::blend([[$score, 200, 0.6], [$views, 100000, 0.2], [$answers, 20, 0.2]]),
                );
            }
        }

        if ($succeeded === 0) {
            throw $failure ?? new SourceFailedException(IngestionErrorCode::InvalidPayload);
        }

        return new FetchBatch(array_values($items), [], malformed: $malformed);
    }
}
