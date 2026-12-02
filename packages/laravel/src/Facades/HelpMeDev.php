<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Facades;

use HelpMeDev\Laravel\Network\Data\CepLookup;
use HelpMeDev\Laravel\Network\Data\CnpjLookup;
use HelpMeDev\Laravel\Network\Data\DnsLookup;
use HelpMeDev\Laravel\Network\Data\DomainRdap;
use HelpMeDev\Laravel\Network\Data\ReverseDns;
use HelpMeDev\Laravel\Network\Data\SiteFiles;
use HelpMeDev\Laravel\Network\Data\TlsCheck;
use HelpMeDev\Laravel\Network\Data\WebInspection;
use HelpMeDev\Laravel\Network\HelpMeDevClient;
use Illuminate\Support\Facades\Facade;

/**
 * @method static DnsLookup dnsLookup(string $hostname, array $types = [])
 * @method static ReverseDns reverseDns(string $ip)
 * @method static DomainRdap domainRdap(string $hostname)
 * @method static CepLookup cep(string $cep)
 * @method static CnpjLookup cnpj(string $cnpj)
 * @method static WebInspection inspectUrl(string $url)
 * @method static TlsCheck tlsCheck(string $hostname, ?int $port = null)
 * @method static SiteFiles siteFiles(string $url)
 *
 * @see HelpMeDevClient
 */
final class HelpMeDev extends Facade
{
    protected static function getFacadeAccessor(): string
    {
        return HelpMeDevClient::class;
    }
}
