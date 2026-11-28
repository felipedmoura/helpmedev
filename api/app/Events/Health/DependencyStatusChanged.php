<?php

namespace App\Events\Health;

use App\Enums\Health\Dependency;
use App\Enums\Health\HealthStatus;

final readonly class DependencyStatusChanged
{
    public function __construct(
        public Dependency $dependency,
        public HealthStatus $old,
        public HealthStatus $new,
    ) {}
}
