<?php

namespace App\Services\Content;

use App\Data\Content\Classification;
use App\Data\Content\DiscoveredItem;
use App\Data\Content\FetchBatch;
use App\Data\Content\NormalizedItem;
use App\Data\Content\PublicationDecision;
use App\Data\Content\QualityScore;
use App\Enums\Content\ContentStatus;
use App\Enums\Content\IngestionErrorCode;
use App\Enums\Content\RunOutcome;
use App\Enums\Content\SourceHealth;
use App\Events\Content\ContentSourceHealthChanged;
use App\Events\Content\IngestionRunCompleted;
use App\Exceptions\Content\SourceFailedException;
use App\Http\Integrations\Netkit\NetkitClient;
use App\Models\ContentItem;
use App\Models\ContentMention;
use App\Models\ContentSource;
use App\Models\IngestionRun;
use App\Services\Content\Connectors\ConnectorRegistry;
use App\Services\Content\Connectors\SourceHttp;
use App\Services\Content\Pipeline\Classifier;
use App\Services\Content\Pipeline\ContentNormalizer;
use App\Services\Content\Pipeline\Deduplicator;
use App\Services\Content\Pipeline\Enricher;
use App\Services\Content\Pipeline\ItemValidator;
use App\Services\Content\Pipeline\PublicationPolicy;
use App\Services\Content\Pipeline\QualityScorer;
use App\Telemetry\Tracing;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use OpenTelemetry\API\Trace\SpanInterface;
use Throwable;

/**
 * One synchronization of one source:
 *
 * Source Discovery → Fetching (connector) → Validation → Normalization → Deduplication → Classification →
 * Enrichment → Relevance scoring → Persistence → Publication.
 *
 * Isolation is the point of this class. Whatever goes wrong (the source is down, answers nonsense, one item breaks a
 * query), the run records it on that source, backs that source off and returns: it never throws, so one failing
 * source cannot prevent the others from running.
 */
final class IngestionService
{
    /** Longest a failing source waits before the next attempt. */
    private const int MAX_BACKOFF_MINUTES = 1440;

    /** Below this many requests left in the source's quota, the next run is pushed back. */
    private const int LOW_QUOTA = 3;

    public function __construct(
        private readonly ConnectorRegistry $connectors,
        private readonly ItemValidator $validator,
        private readonly ContentNormalizer $normalizer,
        private readonly Classifier $classifier,
        private readonly Enricher $enricher,
        private readonly QualityScorer $scorer,
        private readonly PublicationPolicy $policy,
        private readonly NetkitClient $netkit,
        private readonly Tracing $tracing,
    ) {}

    public function run(ContentSource $source): IngestionRun
    {
        return $this->tracing->inSpan('content.ingest', fn (SpanInterface $span): IngestionRun => $this->execute($source, $span), attributes: [
            'helpmedev.content.source' => $source->slug,
            'helpmedev.content.connector' => $source->connector->value,
        ]);
    }

    private function execute(ContentSource $source, SpanInterface $span): IngestionRun
    {
        $startedAt = CarbonImmutable::now();
        $clock = hrtime(true);
        $counters = new RunCounters;
        $cursor = $source->cursor;
        $outcome = RunOutcome::Success;
        $error = null;
        $retryAfter = null;
        $quotaLow = false;

        try {
            $connector = $this->connectors->get($source->connector);
            $http = new SourceHttp($this->netkit, $connector->allowedHosts($source));

            $batch = $this->tracing->inSpan(
                'content.fetch',
                static fn (): FetchBatch => $connector->fetch($source, $http),
                attributes: ['helpmedev.content.source' => $source->slug],
            );

            $quotaLow = $http->rateLimitRemaining !== null && $http->rateLimitRemaining < self::LOW_QUOTA;
            $cursor = $batch->cursor;
            $counters->rejected += $batch->malformed;

            if ($batch->notModified) {
                $outcome = RunOutcome::NotModified;
            } else {
                $this->process($source, $batch, $counters);
            }
        } catch (SourceFailedException $e) {
            $outcome = RunOutcome::Failed;
            $error = $e->errorCode;
            $retryAfter = $e->retryAfter;
        } catch (Throwable $e) {
            // Never the message: it may carry a payload fragment or a URL. The class and place are enough to find it.
            Log::error('content.ingest_unexpected', ['source' => $source->slug, 'exception' => $e::class, 'at' => basename($e->getFile()).':'.$e->getLine()]);

            $outcome = RunOutcome::Failed;
            $error = IngestionErrorCode::Unexpected;
        }

        $run = $this->finish($source, $startedAt, $clock, $counters, $outcome, $error, $cursor, $retryAfter, $quotaLow);

        $span->setAttributes([
            'helpmedev.content.outcome' => $outcome->value,
            'helpmedev.content.fetched' => $run->fetched,
            'helpmedev.content.created' => $run->created,
            'helpmedev.content.duplicates' => $run->merged_duplicates,
        ]);

        return $run;
    }

    private function process(ContentSource $source, FetchBatch $batch, RunCounters $counters): void
    {
        $dedup = new Deduplicator;
        $cap = max(1, (int) config('helpmedev.content.max_items_per_run'));

        foreach (array_slice($batch->items, 0, $cap) as $raw) {
            $counters->fetched++;

            try {
                $this->processItem($source, $raw, $dedup, $counters);
            } catch (Throwable $e) {
                // One bad item must not cost the rest of the batch.
                $counters->rejected++;

                Log::warning('content.item_failed', ['source' => $source->slug, 'exception' => $e::class, 'at' => basename($e->getFile()).':'.$e->getLine()]);
            }
        }
    }

    private function processItem(ContentSource $source, DiscoveredItem $raw, Deduplicator $dedup, RunCounters $counters): void
    {
        if ($this->validator->validate($raw) !== null || ($item = $this->normalizer->normalize($raw)) === null) {
            $counters->rejected++;

            return;
        }

        if (($existing = $dedup->find($source, $item)) !== null) {
            $this->recordSighting($source, $existing, $item);
            $counters->mergedDuplicates++;

            return;
        }

        $classification = $this->enricher->enrich($item, $this->classifier->classify($item, $source));
        $score = $this->scorer->score($source, $item, $classification);
        $decision = $this->policy->decide($source, $item, $classification, $score);

        try {
            $created = $this->persist($source, $item, $classification, $score, $decision);
        } catch (UniqueConstraintViolationException $e) {
            $this->recordRaceLoser($source, $item, $dedup, $e);
            $counters->mergedDuplicates++;

            return;
        }

        $dedup->remember($created);

        match ($decision->status) {
            ContentStatus::Rejected => $counters->rejected++,
            ContentStatus::Quarantined => $counters->quarantined++,
            default => null,
        };

        $counters->created++;
    }

    /**
     * Another run stored the item between our lookup and our insert: for this run it is a sighting, not a new item.
     *
     * @throws UniqueConstraintViolationException When the conflict is not an item we can find.
     */
    private function recordRaceLoser(ContentSource $source, NormalizedItem $item, Deduplicator $dedup, UniqueConstraintViolationException $conflict): void
    {
        $existing = $dedup->find($source, $item);

        if ($existing === null) {
            throw $conflict;
        }

        $this->recordSighting($source, $existing, $item);
    }

    private function persist(ContentSource $source, NormalizedItem $item, Classification $classification, QualityScore $score, PublicationDecision $decision): ContentItem
    {
        return DB::transaction(function () use ($source, $item, $classification, $score, $decision): ContentItem {
            $now = CarbonImmutable::now();

            $created = ContentItem::query()->create([
                'kind' => $item->kind,
                'status' => $decision->status,
                'title' => $item->title,
                'summary' => $item->summary,
                'url' => $item->url,
                'url_hash' => $item->urlHash,
                'title_fingerprint' => $item->titleFingerprint,
                'content_hash' => $item->contentHash,
                'author' => $item->author,
                'language' => $item->language,
                'published_at' => $item->publishedAt,
                'discovered_at' => $now,
                'topics' => $classification->topics,
                'technologies' => $classification->technologies,
                'classification' => $classification->evidence,
                'quality_score' => $score->total,
                'score_breakdown' => $score->toBreakdown(),
                'rejection_reason' => $decision->rejection,
                'primary_source_id' => $source->id,
            ]);

            $created->mentions()->create([
                'source_id' => $source->id,
                'external_id' => $item->externalId,
                'url' => $item->mentionUrl,
                'metrics' => $item->metrics,
                'first_seen_at' => $now,
                'last_seen_at' => $now,
            ]);

            return $created;
        });
    }

    /**
     * Records that this source showed an item we already know: a new mention (another source, or the same one's
     * engagement figures moving) and, when that changes the picture, a new score. The item's text and status are
     * never rewritten by a later sighting.
     */
    private function recordSighting(ContentSource $source, ContentItem $existing, NormalizedItem $item): void
    {
        DB::transaction(function () use ($source, $existing, $item): void {
            $now = CarbonImmutable::now();
            $mention = ContentMention::query()->firstOrNew(['source_id' => $source->id, 'external_id' => $item->externalId]);
            $isNew = !$mention->exists;

            $mention->fill(['item_id' => $existing->id, 'url' => $item->mentionUrl, 'metrics' => $item->metrics, 'last_seen_at' => $now]);

            if ($isNew) {
                $mention->first_seen_at = $now;
            }

            $moved = $isNew || $mention->isDirty('metrics');
            $mention->save();

            if (!$moved || $existing->status->isFinal()) {
                return;
            }

            $score = $this->scorer->withSighting($existing->score_breakdown, $existing->mentions()->count(), $item->engagement);

            if ($score !== null) {
                $existing->forceFill(['quality_score' => $score->total, 'score_breakdown' => $score->toBreakdown()])->save();
            }
        });
    }

    /**
     * Records the run and moves the source's state in one transaction; events fire once it is committed.
     *
     * @param array<string, mixed> $cursor
     */
    private function finish(
        ContentSource $source,
        CarbonImmutable $startedAt,
        int|float $clock,
        RunCounters $counters,
        RunOutcome $outcome,
        ?IngestionErrorCode $error,
        array $cursor,
        ?int $retryAfter,
        bool $quotaLow,
    ): IngestionRun {
        $finishedAt = CarbonImmutable::now();
        $oldHealth = $source->health;

        $run = DB::transaction(function () use ($source, $startedAt, $finishedAt, $clock, $counters, $outcome, $error, $cursor, $retryAfter, $quotaLow): IngestionRun {
            $failed = $outcome->isFailure();
            $failures = $failed ? $source->consecutive_failures + 1 : 0;

            $source->forceFill([
                'cursor' => $failed ? $source->cursor : $cursor,
                'health' => SourceHealth::forFailures($failures),
                'consecutive_failures' => $failures,
                'last_attempt_at' => $startedAt,
                'last_success_at' => $failed ? $source->last_success_at : $finishedAt,
                'last_error_code' => $error,
                'next_run_at' => $this->nextRun($source, $finishedAt, $failures, $retryAfter, $quotaLow),
            ])->save();

            return $source->runs()->create([
                'started_at' => $startedAt,
                'finished_at' => $finishedAt,
                'outcome' => $outcome,
                'fetched' => $counters->fetched,
                'created' => $counters->created,
                'merged_duplicates' => $counters->mergedDuplicates,
                'rejected' => $counters->rejected,
                'quarantined' => $counters->quarantined,
                'error_code' => $error,
                'duration_ms' => (int) round((hrtime(true) - $clock) / 1e6),
            ]);
        });

        if ($oldHealth !== $source->health) {
            event(new ContentSourceHealthChanged($source, $oldHealth, $source->health));
        }

        event(new IngestionRunCompleted($run, $source->slug));

        return $run;
    }

    /**
     * Success: one interval later, spread by ±10% so sources that started together drift apart. Failure: the interval
     * doubles with every consecutive failure up to a day, and never sooner than the source asked.
     */
    private function nextRun(ContentSource $source, CarbonImmutable $from, int $failures, ?int $retryAfter, bool $quotaLow): CarbonImmutable
    {
        $interval = max(5, $source->interval_minutes);

        if ($failures === 0) {
            $spread = (int) round($interval * random_int(-10, 10) / 100);

            return $from->addMinutes(($quotaLow ? $interval * 2 : $interval) + $spread);
        }

        $backoff = min(self::MAX_BACKOFF_MINUTES, $interval * (2 ** min($failures - 1, 10)));

        return $from->addMinutes($backoff)->max($from->addSeconds($retryAfter ?? 0));
    }
}
