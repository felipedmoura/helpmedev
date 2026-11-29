# @helpmedev/core

The logic behind [HelpMeDev](../../README.md)'s tools as a typed library and a CLI. Pure functions, no network, no DOM,
Node ≥ 20 (Web Crypto). The web app is the source of truth; this package re-exports and bundles it
([ADR 0018](../../docs/adr/0018-core-package-and-cli.md)).

```bash
npm i @helpmedev/core
```

```ts
import { buildPix, parsePix, isValidCpf, businessDaysBetween, parseIsoDate, cidr } from '@helpmedev/core';

isValidCpf('529.982.247-25'); // true
const pix = buildPix({ key: 'ana@example.com', name: 'Ana Souza', city: 'Recife', amount: '12,50' });
pix.ok && parsePix(pix.code)?.crcValid; // true
cidr('192.168.10.37/22')?.network; // '192.168.8.0'
```

## What is included

Brazilian documents (CPF, CNPJ incl. alphanumeric, PIS, CNH, RENAVAM, CEP, voter ID, CNS, masks), Pix BR Code, boleto,
NF-e access keys, holidays and business days, cron, CIDR, colors and WCAG contrast, number bases, data sizes,
ULID/NanoID/KSUID, TOTP, JWT decoding, hashes, JSON/YAML/CSV converters, JSON to types, escaping, identifiers, SQL
formatting, diff, cURL conversion, CSP and SPF/DKIM/DMARC analysis, semver ranges (npm/Composer), `docker run` ⇄ Compose,
time zones, sensitive-data redaction, layered decoding, invisible characters, PostgreSQL EXPLAIN, HAR and log parsing,
and the Laravel generators (CREATE TABLE or JSON → migration, model, FormRequest, Resource, Factory). Not included on
purpose: anything that needs a DOM (XML formatting, NF-e XML, QR), a validator with dependencies (JSON Schema) or the
network (DNS, HTTP inspection, CEP/CNPJ).

## CLI

```bash
helpmedev cpf validate 529.982.247-25        # exit code 0 when valid, 1 otherwise
helpmedev cnpj generate --count 3
helpmedev pix build ana@example.com "Ana Souza" Recife 12.50
helpmedev boleto validate "<linha digitável>"
helpmedev holidays 2026
helpmedev business-days 2026-04-27 2026-05-01
helpmedev cron "0 9 * * 1-5" --count 3
helpmedev cidr 10.0.0.0/22 --json
helpmedev curl "curl -X POST https://api.dev -d a=1" --to python
helpmedev --help
```

## Develop

```bash
cd packages/core
npm install
npm test        # build, then test the library, the CLI and the type declarations
```

Add a function to `src/index.ts` to make it public. Publishing is manual: `npm publish --access public`.
