<?php

namespace App\Enums;

enum Queue: string
{
    case Default = 'default';
    /** Content ingestion: slow, network-bound jobs that must never delay health probes. */
    case Ingestion = 'ingestion';
}
