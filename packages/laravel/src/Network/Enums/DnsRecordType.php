<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Enums;

enum DnsRecordType: string
{
    case A = 'A';
    case Aaaa = 'AAAA';
    case Cname = 'CNAME';
    case Mx = 'MX';
    case Ns = 'NS';
    case Txt = 'TXT';
}
