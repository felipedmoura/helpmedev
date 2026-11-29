# 0021. Public Brazilian records (CEP, CNPJ) are looked up through BrasilAPI

- Status: Accepted
- Date: 2026-11-29

## Context

Developers often need the address behind a CEP or the registration behind a CNPJ (legal name, status, CNAE,
address, board members) while testing forms and integrations. The data is public, but the browser cannot get it
on its own: the official sources have no CORS-enabled API, and calling a third party from the browser would expose
the visitor's IP to it. Every tool so far that needs the network either stays on our servers (DNS) or discloses only
a domain to its registry (RDAP, ADR 0017).

## Decision

- The lookups go through the usual chain: API (validation, cache, rate limit, audit) → netkit → BrasilAPI
  (`https://brasilapi.com.br/api/cep/v2/…` and `/cnpj/v1/…`), an open-source aggregator of public sources.
- netkit's `internal/brasilapi` uses the public-address-only dialer of ADR 0017, HTTPS only, at most 3 redirects,
  8 s timeout and a 256 KiB body cap. The base URL is fixed in code: users never choose the host.
- Both layers validate the input: CEP must have 8 digits; CNPJ must have 14 characters with valid check digits,
  numeric or alphanumeric (the Receita Federal format adopted in 2026).
- **Disclosure**: the CEP or CNPJ is sent to BrasilAPI (and, through it, to its sources). The tools and the privacy
  page say so. The visitor's IP is never forwarded.
- Answers are cached per number (CEP 7 days, CNPJ 1 day, "not found" at most 1 hour), so a number reaches the third
  party at most once per TTL. Nothing else is stored. Audit events carry only the outcome and the cached flag.
- Board members (QSA) are shown because the Receita Federal publishes them; the masked partner CPF is dropped in
  netkit. Contact data is limited to the company's own registered phone and e-mail.
- `RATE_LIMIT_BR_LOOKUP` (default 20/min per IP) limits both routes together.

## Consequences

- If BrasilAPI is down or changes its contract, the routes answer 503 like the other netkit tools; payloads that
  break the contract are never cached.
- Alphanumeric CNPJs are accepted and validated even while the upstream may not know them yet; it then answers "not
  found".
- Replacing BrasilAPI only touches `internal/brasilapi`: the netkit contract (`/v1/br/cep`, `/v1/br/cnpj`) stays.
