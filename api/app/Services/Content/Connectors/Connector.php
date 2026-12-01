<?php

namespace App\Services\Content\Connectors;

use App\Data\Content\FetchBatch;
use App\Enums\Content\ConnectorType;
use App\Exceptions\Content\SourceFailedException;
use App\Models\ContentSource;

/**
 * The contract every content source implements (docs/guides/adding-a-content-connector.md).
 *
 * A connector knows one source's API or feed: how to ask, how to read the answer, how to resume where the last run
 * ended and how popular an item is for that audience. It does nothing else. Scheduling, retries, rate limits,
 * deduplication, classification, scoring and publication belong to the engine, which is why a new connector never
 * touches it.
 */
interface Connector
{
    public function type(): ConnectorType;

    /**
     * Laravel validation rules for a source's `config`, applied when sources are synced from Git.
     *
     * @return array<string, mixed>
     */
    public static function configRules(): array;

    /**
     * Exact hostnames the connector may contact for this source. Netkit refuses everything else, redirects included.
     *
     * @return list<string>
     */
    public function allowedHosts(ContentSource $source): array;

    /**
     * Reads what is new since the last run. Fields are untrusted: return what the source said, in `DiscoveredItem`,
     * and let the pipeline sanitize.
     *
     * @throws SourceFailedException When the source cannot be read at all in this run.
     */
    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch;
}
