<?php

namespace App\Enums\Dns;

use App\Enums\Concerns\Collectable;

/**
 * Record types supported by the netkit resolver. Values match the wire contract.
 */
enum DnsRecordType: string
{
    use Collectable;

    case A = 'A';
    case AAAA = 'AAAA';
    case CNAME = 'CNAME';
    case MX = 'MX';
    case NS = 'NS';
    case TXT = 'TXT';
}
