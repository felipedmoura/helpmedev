<?php

use App\Enums\Dns\DnsRecordType;
use App\Enums\Health\Dependency;
use App\Enums\Health\HealthStatus;
use App\Events\Dns\DnsLookupPerformed;
use App\Events\Health\DependencyStatusChanged;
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
