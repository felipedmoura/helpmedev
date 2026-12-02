# Changelog

All notable changes to `helpmedev/laravel`. The format follows [Keep a Changelog](https://keepachangelog.com), and the
package follows [Semantic Versioning](https://semver.org): new rules, classes and findings are minor releases; a change
to what an existing method returns (including the stable `code` of a finding) is a major release.

## [0.1.0] - Unreleased

First release, developed in the HelpMeDev monorepo ([ADR 0029](../../docs/adr/0029-native-laravel-package.md)).

### Added

- Validation rules and static helpers for CPF, CNPJ (numeric and alphanumeric), PIS/PASEP, CNH, RENAVAM, CEP, voter ID,
  CNS, NF-e/CT-e access keys, boleto lines, credit cards and bank accounts (Banco do Brasil, Bradesco, Itaú), with
  messages in English, Portuguese, Spanish and French.
- Generators for test data (documents, access keys, cards, bank accounts) and document masks.
- Pix "copia e cola": build a static code, read any BR Code, CRC-16.
- Brazilian national holidays and business-day arithmetic.
- SPF, DKIM and DMARC analyzers and a Content-Security-Policy analyzer, returning findings with stable codes.
- A typed client of the HelpMeDev API for DNS, reverse DNS, RDAP, CEP, CNPJ, HTTP inspection, TLS certificate checks
  and public site files (robots.txt, sitemap.xml, security.txt, llms.txt), with the
  `HelpMeDev` facade and typed exceptions.
- Supports PHP 8.2 to 8.5 and Laravel 11, 12 and 13 (Laravel 13 needs PHP 8.3).
