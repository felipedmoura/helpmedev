# Security Policy

## Supported versions

Only the latest release on the `main` branch receives security fixes.

## Reporting a vulnerability

**Do not open a public issue.** Use GitHub's
[private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)
(repository → *Security* → *Report a vulnerability*).

Please include the affected component (`web-ui`, `api`, `netkit`, infrastructure), reproduction steps, impact,
and the `X-Request-Id` of relevant requests if available. We aim to acknowledge reports within 3 business days
and to agree on a disclosure date after a fix is available. Good-faith research that respects users' privacy,
avoids service degradation and does not access other people's data is welcome; we will not pursue legal action
against it.

## Scope and design notes

HelpMeDev has no accounts, so there is no user data to exfiltrate by design. Areas of interest:

- Ways to make a tool send user input anywhere when it is marked as local.
- XSS or CSP bypasses in the web UI.
- Rate-limit bypasses, request smuggling, resource exhaustion against the API or netkit.
- Reaching internal services or internal DNS names (SSRF) through server-side tools, in particular the HTTP inspector
  and the domain lookup (see [ADR 0017](docs/adr/0017-ssrf-guarded-outbound-inspection.md) for the controls: public
  addresses only, checked at dial time and on every redirect, allowed ports, bounded bodies and time).
- Ways to make the app store or transmit what users type into local tools, or to read another user's data from the
  URL fragment, local storage or service-worker cache.
- Container escapes or privilege issues in the provided Compose/Docker configuration.

Out of scope: denial of service through sheer volume, reports from automated scanners without a demonstrated
impact, missing headers on development-only endpoints.

The security model is described in [docs/architecture/overview.md](docs/architecture/overview.md#security-model).
