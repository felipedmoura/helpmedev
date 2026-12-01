<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Enums;

/** Outcome of one DNS query (a record type, or a reverse lookup). */
enum DnsStatus: string
{
    case Ok = 'ok';
    case NoRecords = 'no_records';
    case NotFound = 'not_found';
    case Timeout = 'timeout';
    case Failed = 'failed';
}
