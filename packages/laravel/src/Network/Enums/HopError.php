<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Enums;

/** Why a hop of an HTTP inspection could not be fetched. */
enum HopError: string
{
    case BlockedAddress = 'blocked_address';
    case BlockedRedirect = 'blocked_redirect';
    case DnsFailed = 'dns_failed';
    case ConnectFailed = 'connect_failed';
    case TlsFailed = 'tls_failed';
    case Timeout = 'timeout';
    case RequestFailed = 'request_failed';
}
