<?php

use App\Jobs\Health\ProbeDependenciesJob;
use Illuminate\Support\Facades\Schedule;

Schedule::job(new ProbeDependenciesJob)->everyMinute();
