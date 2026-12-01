<?php

use App\Data\Content\PruneReport;
use App\Data\Content\SourcesSyncReport;
use App\Enums\Content\ContentStatus;
use App\Enums\Content\IngestionErrorCode;
use App\Enums\Content\RunOutcome;
use App\Enums\Content\SourceHealth;
use App\Enums\Dns\DnsRecordType;
use App\Enums\Health\Dependency;
use App\Enums\Health\HealthStatus;
use App\Events\Content\ContentItemStatusChanged;
use App\Events\Content\ContentPruned;
use App\Events\Content\ContentSourceEnabledChanged;
use App\Events\Content\ContentSourceHealthChanged;
use App\Events\Content\ContentSourcesSynced;
use App\Events\Content\IngestionRunCompleted;
use App\Events\Dns\DnsLookupPerformed;
use App\Events\Health\DependencyStatusChanged;
use App\Models\ContentItem;
use App\Models\ContentSource;
use App\Models\IngestionRun;
use Illuminate\Support\Facades\Log;
use Psr\Log\LoggerInterface;

beforeEach(function () {
    $this->audit = Mockery::mock(LoggerInterface::class);
    Log::shouldReceive('channel')->with('audit')->andReturn($this->audit);
});

it('audits DNS lookups', function () {
    $this->audit->shouldReceive('log')->once()->with('info', 'dns.lookup_performed', [
        'action' => 'dns.lookup_performed',
        'types' => ['A', 'TXT'],
        'cached' => true,
        'duration_ms' => 7,
    ]);

    event(new DnsLookupPerformed([DnsRecordType::A, DnsRecordType::TXT], cached: true, durationMs: 7));
});

it('audits dependency outages as warnings', function () {
    $this->audit->shouldReceive('log')->once()->with('warning', 'health.dependency_status_changed', [
        'action' => 'health.dependency_status_changed',
        'dependency' => 'netkit',
        'old' => 'up',
        'new' => 'down',
    ]);

    event(new DependencyStatusChanged(Dependency::Netkit, HealthStatus::Up, HealthStatus::Down));
});

it('audits ingestion runs with counters and a code, never a URL or a title', function () {
    $source = ContentSource::factory()->make(['slug' => 'good-blog']);
    $run = IngestionRun::factory()->make(['outcome' => RunOutcome::Success, 'fetched' => 10, 'created' => 6, 'merged_duplicates' => 3, 'rejected' => 1, 'quarantined' => 0, 'duration_ms' => 1234]);

    $this->audit->shouldReceive('log')->once()->with('info', 'content.ingestion_run_completed', [
        'action' => 'content.ingestion_run_completed',
        'source' => 'good-blog',
        'outcome' => 'success',
        'fetched' => 10,
        'created' => 6,
        'merged_duplicates' => 3,
        'rejected' => 1,
        'quarantined' => 0,
        'error' => null,
        'duration_ms' => 1234,
    ]);

    event(new IngestionRunCompleted($run, $source->slug));
});

it('audits failed runs as warnings with their error code', function () {
    $run = IngestionRun::factory()->make(['outcome' => RunOutcome::Failed, 'error_code' => IngestionErrorCode::RateLimited, 'fetched' => 0, 'created' => 0, 'merged_duplicates' => 0, 'rejected' => 0, 'quarantined' => 0, 'duration_ms' => 10]);

    $this->audit->shouldReceive('log')->once()->with('warning', 'content.ingestion_run_completed', Mockery::on(fn (array $context) => $context['error'] === 'rate_limited' && $context['outcome'] === 'failed'));

    event(new IngestionRunCompleted($run, 'good-blog'));
});

it('audits sources that start failing as errors and recoveries as information', function () {
    $source = ContentSource::factory()->make(['slug' => 'good-blog']);

    $this->audit->shouldReceive('log')->once()->with('error', 'content.source_health_changed', ['action' => 'content.source_health_changed', 'source' => 'good-blog', 'old' => 'degraded', 'new' => 'failing']);
    $this->audit->shouldReceive('log')->once()->with('info', 'content.source_health_changed', ['action' => 'content.source_health_changed', 'source' => 'good-blog', 'old' => 'failing', 'new' => 'healthy']);

    event(new ContentSourceHealthChanged($source, SourceHealth::Degraded, SourceHealth::Failing));
    event(new ContentSourceHealthChanged($source, SourceHealth::Failing, SourceHealth::Healthy));
});

it('audits review decisions by item id only', function () {
    $item = ContentItem::factory()->make(['id' => 'item-1', 'title' => 'A private-looking title']);

    $this->audit->shouldReceive('log')->once()->with('info', 'content.item_status_changed', ['action' => 'content.item_status_changed', 'item' => 'item-1', 'old' => 'quarantined', 'new' => 'published']);

    event(new ContentItemStatusChanged($item, ContentStatus::Quarantined, ContentStatus::Published));
});

it('audits source toggles, syncs and pruning', function () {
    $this->audit->shouldReceive('log')->once()->with('info', 'content.source_enabled_changed', ['action' => 'content.source_enabled_changed', 'source' => 'good-blog', 'old' => true, 'new' => false]);
    $this->audit->shouldReceive('log')->once()->with('info', 'content.sources_synced', ['action' => 'content.sources_synced', 'created' => 1, 'updated' => 2, 'unchanged' => 3, 'disabled' => 4]);
    $this->audit->shouldReceive('log')->once()->with('info', 'content.pruned', ['action' => 'content.pruned', 'archived' => 5, 'purged_items' => 6, 'purged_runs' => 7]);

    event(new ContentSourceEnabledChanged(ContentSource::factory()->make(['slug' => 'good-blog']), true, false));
    event(new ContentSourcesSynced(new SourcesSyncReport(1, 2, 3, 4)));
    event(new ContentPruned(new PruneReport(5, 6, 7)));
});
