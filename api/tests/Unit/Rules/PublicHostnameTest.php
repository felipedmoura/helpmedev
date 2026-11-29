<?php

use App\Rules\PublicHostname;

it('accepts public hostnames', function (string $hostname) {
    expect(PublicHostname::passes($hostname))->toBeTrue();
})->with([
    'example.com',
    'sub.domain.example.org',
    'a-b.co',
    'xn--bcher-kva.de',
    'deep.'.str_repeat('a', 63).'.io',
    'xn--p1ai.xn--p1ai',
    'dmarc service label' => '_dmarc.example.org',
    'dkim selector' => 'google._domainkey.example.org',
]);

it('rejects non-public or malformed hostnames', function (string $hostname) {
    expect(PublicHostname::passes($hostname))->toBeFalse();
})->with([
    'single label' => 'redis',
    'localhost' => 'localhost',
    'local suffix' => 'nas.local',
    'internal suffix' => 'api.internal',
    'reverse zone' => '1.0.0.127.in-addr.arpa',
    'ipv4' => '192.168.0.1',
    'ipv6' => '::1',
    'leading hyphen' => '-bad.com',
    'trailing hyphen' => 'bad-.com',
    'empty label' => 'bad..com',
    'underscore' => 'my_host.com',
    'trailing underscore' => 'host_.example.org',
    'double underscore' => '__dmarc.example.org',
    'lone underscore' => '_.example.org',
    'underscore tld' => 'example._com',
    'uppercase' => 'Example.com',
    'label too long' => str_repeat('a', 64).'.com',
    'too long' => str_repeat('a.', 127).'com',
    'url' => 'https://example.com',
    'with port' => 'example.com:443',
    'numeric tld' => 'example.123',
]);
