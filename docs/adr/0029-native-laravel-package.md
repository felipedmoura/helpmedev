# 0029. A native Laravel package instead of wrapping Node

- Status: Accepted
- Date: 2026-12-01

## Context

The tool logic lives in TypeScript and ships as `@helpmedev/core` (ADR 0018). People who integrate from other
stacks asked to use the generators and validators from their own system, without depending on Node. Laravel comes
first.

## Decision

- **`helpmedev/laravel`** (`packages/laravel`) is written in plain PHP (8.2+, Laravel 11 to 13). It does not call
  Node, does not use the network and adds no runtime dependency beyond Laravel itself.
- **Version 1 ports the Brazilian documents** (CPF, CNPJ including alphanumeric, PIS/PASEP, CNH, RENAVAM, CEP,
  voter ID, masks) as static classes plus Laravel validation rules, translated to the four UI locales. It is the
  most requested logic, it is pure arithmetic, and it is what a Laravel app validates in forms.
- **Version 1.1 adds Pix (build and read, CRC-16), boleto lines, Brazilian holidays and business days**, the next most
  used logic that Laravel does not ship.
- **Version 1.2 adds NF-e/CT-e access keys, CNS, credit cards (Luhn and brands) and bank accounts** (Banco do Brasil,
  Bradesco, Itaú), each with a form rule where it applies.
- **Version 1.3 adds the SPF, DKIM and DMARC analyzers and the CSP analyzer.** They return findings with stable codes
  and levels instead of prose, so the package ships no text that would need four translations.
- **One source of truth is kept by tests, not by code sharing.** Known numbers are the ones the web UI asserts, every
  generator is checked against its own validator, and the port was cross-checked against `@helpmedev/core` with 3,900
  generated and random documents, 1,034 Pix, CRC and calendar values 400 boleto lines 3,600 fiscal key, CNS, card and bank account values and 1,615 SPF, DMARC, DKIM, CSP and domain cases (no mismatch).
  The last run found a real difference (`pct=0x10` is 16 in JavaScript), now fixed and covered by a test. CI runs the suite on the oldest and newest supported PHP.
- **The network tools are a typed client of the REST API**, since they need a server anyway: `HelpMeDev::dnsLookup()`,
  `reverseDns()`, `domainRdap()`, `cep()`, `cnpj()` and `inspectUrl()` return read-only data objects and throw typed
  exceptions (validation, rate limit, API error). The base URL has no default, because there is no canonical host.
- **Distribution through a split repository.** Packagist needs the package at a repository root, so
  `scripts/split-laravel-package.sh` publishes `packages/laravel` (history included) to a read-only repository and
  tags it; the monorepo stays the only place to change code. CI runs PHP 8.2 to 8.5 against Laravel 11, 12 and 13.
- **No hosted API for local tools.** Exposing them over REST would break the promise that they run on the device.

## Alternatives considered

- **Wrap the Node CLI:** fastest, but it requires Node on every server, which is what people asked to avoid.
- **Embed the bundled JS in QuickJS or V8:** one logic, but a native extension per host, hard to install.

## Consequences

- Each ported algorithm exists twice and must change together; the shared known numbers are the guard rail.
- Other languages (Python, Java) follow the same decision: native ports for the most used logic, tested against the
  same numbers. Wider coverage and the REST client for the network tools come next.
