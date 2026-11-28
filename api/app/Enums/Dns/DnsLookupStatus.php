<?php

namespace App\Enums\Dns;

/**
 * Outcome of resolving one record type.
 */
enum DnsLookupStatus: string
{
    case Ok = 'ok';
    case NoRecords = 'no_records';
    case NotFound = 'not_found';
    case Timeout = 'timeout';
    case Failed = 'failed';
}
