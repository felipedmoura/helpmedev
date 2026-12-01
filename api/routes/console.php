<?php

use App\Jobs\Content\DispatchDueSourcesJob;
use App\Jobs\Content\PruneContentJob;
use App\Jobs\Health\ProbeDependenciesJob;
use Illuminate\Support\Facades\Schedule;

Schedule::job(new ProbeDependenciesJob)->everyMinute();

// Content ingestion (ADR 0031). Each source has its own interval; this only finds the ones that are due.
Schedule::job(new DispatchDueSourcesJob)->everyFiveMinutes();
Schedule::job(new PruneContentJob)->dailyAt('03:30');
