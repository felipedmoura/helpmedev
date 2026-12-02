# helpmedev/laravel

[HelpMeDev](../../README.md)'s Brazilian document logic as a Laravel package: validation rules, generators and
formatters in plain PHP. No Node, no network, no database. It follows the same algorithms as the website and
[`@helpmedev/core`](../core/README.md), so a number is valid here exactly when it is valid there
([ADR 0029](../../docs/adr/0029-native-laravel-package.md)).

Requires PHP 8.2+ and Laravel 11, 12 or 13.

```bash
composer require helpmedev/laravel
```

Releases are listed in the [changelog](CHANGELOG.md). Until the first one is on Packagist, add the repository as a
`path` or `vcs` source in your `composer.json`. How releases are made: [guide](../../docs/guides/releasing-the-laravel-package.md).

## Validation rules

```php
use HelpMeDev\Laravel\Rules\{Cep, Cnh, Cnpj, Cpf, Pis, Renavam, VoterId};

$request->validate([
    'cpf'  => ['required', new Cpf],
    'cnpj' => ['required', new Cnpj],   // numeric or alphanumeric (valid since July 2026)
    'cep'  => ['required', new Cep],
]);
```

Values may carry punctuation (`529.982.247-25` and `52998224725` both pass). Messages are translated to English,
Portuguese, Spanish and French by request locale. To change them, run
`php artisan vendor:publish --tag=helpmedev-lang`.

| Rule | Checks |
|---|---|
| `Cpf` | 11 digits, two check digits, rejects repeated digits |
| `Cnpj` | 14 characters (digits or letters), two check digits |
| `Pis` | PIS/PASEP/NIS, 11 digits, one check digit |
| `Cnh` | driver's license number, two check digits |
| `Renavam` | vehicle registry, 11 digits (the legacy 9-digit form is accepted) |
| `Cep` | 8 digits inside the range of a Brazilian state (there is no check digit) |
| `VoterId` | 12 digits, state code and two check digits |

Validators check format and check digits, **not existence**: a valid CPF may belong to nobody.

## Documents: validate, format and generate

Every document class is static and has `isValid()`; most have `format()` and `generate()`.

```php
use HelpMeDev\Laravel\Documents\{Cep, Cnpj, Cpf, DocumentMask};

Cpf::isValid('529.982.247-25');                    // true
Cpf::format('52998224725');                        // '529.982.247-25'
Cpf::generate(formatted: true, uf: 'SP');          // e.g. '123.456.789-09', ninth digit of São Paulo
Cnpj::generate(alphanumeric: true);                // e.g. '12ABC34501DE35'
Cep::uf('01310-100');                              // 'SP'
DocumentMask::format('11222333000181');            // '11.222.333/0001-81'
DocumentMask::strip('529.982.247-25');             // '52998224725'
```

Generated numbers are valid but synthetic: **use them for tests and fixtures only**. They come from `random_int()`.

## Pix, boleto, holidays and business days

```php
use HelpMeDev\Laravel\Payments\{Boleto, Pix, PixPayment};
use HelpMeDev\Laravel\Dates\{BrazilianHolidays, BusinessDays};

$code = Pix::build(new PixPayment(key: 'fulano@example.com', name: 'José da Silva', city: 'São Paulo', amount: '12.50'));
$info = Pix::parse($code);            // PixInfo: crcValid, key, name, city, amount, txid, dynamic, url…
Pix::parse($code)?->crcValid;         // false when the code was edited or corrupted

Boleto::isValid($line);               // 47 (bank) or 48 (utility) digits, every check digit
Boleto::parse($line)?->cents;         // bank, face value in cents, due date, barcode

BrazilianHolidays::of(2026);          // list<Holiday>, with the ones that move with Easter
BusinessDays::between($from, $to);    // start excluded, end included; negative when reversed
BusinessDays::add(new DateTimeImmutable('2026-04-30'), 1); // 2026-05-04
```

- `Pix::build()` throws `InvalidPixException` whose `error` (`PixError`) names the field to fix. Accents are folded to
  ASCII as the BR Code requires.
- `BusinessDays` looks only at each date's calendar day and returns UTC midnights, so daylight-saving changes never
  shift a result. Carnival and Corpus Christi are optional holidays: pass `true` to skip them too.
- The `Boleto` rule validates a typeable line in forms: `['line' => ['required', new \HelpMeDev\Laravel\Rules\Boleto]]`.

## Fiscal keys, health card, credit cards and bank accounts

```php
use HelpMeDev\Laravel\Banking\{Bank, BankAccount};
use HelpMeDev\Laravel\Cards\{CardBrand, CreditCard};
use HelpMeDev\Laravel\Documents\{Cns, NfeAccessKey};

NfeAccessKey::parse($key);                      // uf, year, month, cnpj, cnpjValid, model, series, number…
NfeAccessKey::generate(uf: 'RJ', model: '65');  // NF-e (55), NFC-e (65), CT-e (57), MDF-e (58), CT-e OS (67)
Cns::isValid($cns);                             // SUS card: 1/2 (from a PIS) or 7/8/9 (provisional)

CreditCard::validate('4111 1111 1111 1111');    // CardValidation: valid, brand, lengthOk
CreditCard::generate(CardBrand::Visa);          // GeneratedCard: number, expiry, cvv (tests only)

BankAccount::isValid(Bank::Itau, '1234 / 12345-1');   // Banco do Brasil, Bradesco and Itaú
BankAccount::generate(Bank::Bradesco)->format();      // '7410-1 / 8975347-3'
```

Rules for forms: `new NfeAccessKey`, `new Cns`, `new CreditCard` and `new BankAccount(Bank::Itau)`. Cards are checked
with Luhn and the length of the brand; nothing here knows whether a card or an account exists.

## E-mail authentication and CSP

```php
use HelpMeDev\Laravel\Email\EmailAuth;
use HelpMeDev\Laravel\Facades\HelpMeDev;
use HelpMeDev\Laravel\Network\Enums\DnsRecordType;
use HelpMeDev\Laravel\Security\Csp;

$txt = fn (string $name) => HelpMeDev::dnsLookup($name, [DnsRecordType::Txt])->values(DnsRecordType::Txt);

$spf = EmailAuth::analyzeSpf($txt('example.com'));
$dmarc = EmailAuth::analyzeDmarc($txt('_dmarc.example.com'));
$dkim = EmailAuth::analyzeDkim($txt('selector1._domainkey.example.com'));
$spf->has('spf_softfail');            // findings: code, level (ok, info, warn, fail) and params

$csp = Csp::analyze($response->header('Content-Security-Policy')); // null when empty
$csp->directives;                     // the parsed directives, in header order
$csp->has('unsafe_inline');
```

The analyzers read records you already resolved, so they work offline; `dnsLookup()` is only one way to get the TXT
values. Each finding has a stable `code` (such as `spf_strict`, `dmarc_none`, `no_base_uri`) to map to your own
messages: this package does not ship prose, because wording belongs to your UI. `EmailAuth::COMMON_SELECTORS`,
`normalizeDomain()` and `isSelector()` help when the DKIM selector is unknown.

## Network tools (DNS, RDAP, HTTP inspector, CEP, CNPJ)

These need a server, so they call a HelpMeDev API (yours or a public instance) over its
[REST routes](../../docs/api/openapi.yaml). Set the base URL, including the version:

```dotenv
HELPMEDEV_API_URL=https://your-host/api/v1
HELPMEDEV_TIMEOUT=15
```

```php
use HelpMeDev\Laravel\Facades\HelpMeDev;
use HelpMeDev\Laravel\Network\Enums\DnsRecordType;

$dns = HelpMeDev::dnsLookup('example.com', [DnsRecordType::Mx, DnsRecordType::Txt]);
$dns->values(DnsRecordType::Mx);                 // ['mail.example.com']

HelpMeDev::reverseDns('1.1.1.1');                // ReverseDns: names + forward confirmation
HelpMeDev::domainRdap('example.com')->expiresAt; // DateTimeImmutable|null
HelpMeDev::cep('01001-000')->city;               // 'São Paulo'
HelpMeDev::cnpj('00.000.000/0001-91')->legalName;
HelpMeDev::inspectUrl('example.com')->lastHop()->tls?->daysLeft;
HelpMeDev::tlsCheck('example.com')->chain[0]->daysLeft;        // days until the leaf certificate expires
HelpMeDev::siteFiles('example.com')->file('robots')?->body;    // robots.txt text, or null
```

| Method | Route | Returns |
|---|---|---|
| `dnsLookup(hostname, types)` | `POST /tools/dns/lookup` | `DnsLookup` |
| `reverseDns(ip)` | `POST /tools/dns/reverse` | `ReverseDns` |
| `domainRdap(hostname)` | `POST /tools/domain/rdap` | `DomainRdap` |
| `cep(cep)` | `POST /tools/br/cep` | `CepLookup` |
| `cnpj(cnpj)` | `POST /tools/br/cnpj` | `CnpjLookup` |
| `inspectUrl(url)` | `POST /tools/web/inspect` | `WebInspection` |
| `tlsCheck(hostname, port)` | `POST /tools/tls/check` | `TlsCheck` |
| `siteFiles(url)` | `POST /tools/web/files` | `SiteFiles` |

- Results are typed read-only objects, never arrays. "Not found" (CEP, CNPJ, RDAP) is an ordinary result: check
  `found()` or `outcome`.
- The app locale is sent as `Accept-Language`, so API messages arrive translated.
- Failures throw `HelpMeDevException` (carries `status`, `apiCode`, `requestId`). `ValidationFailedException` adds
  `errors` per field and `RateLimitedException` adds `retryAfterSeconds`. An unreachable API throws the base exception.
- The API limits requests per IP (see each route in the OpenAPI file); results carry third-party data, so treat
  them as data. Publish the config with `php artisan vendor:publish --tag=helpmedev-config`.

## Develop

```bash
cd packages/laravel
composer install
composer test
```

## Roadmap

More local tools ported with the same rule: no new runtime dependency.
