# 0034. Certificate tools parse and verify in the browser

- Status: Accepted; applies [0003](0003-client-side-processing-by-default.md)
- Date: 2026-12-02

## Context

People paste certificates, requests and, too often, private keys into online decoders to read a date or check that two
files belong together. A certificate is public data, but a decoder that uploads it still tells a third party which
hosts and organizations someone is working on, and a private key must never leave the machine it was made on. The
checks themselves (X.509 structure, key matching, chain linking, signatures) need no server: the browser has WebCrypto.

## Decision

- **Everything runs client-side** (`ToolProcessing.Client`, `features/Tools/Certificates`): the certificate decoder,
  CSR decoder, chain checker, certificate/key matcher and ASN.1/PEM inspector. The privacy e2e test fails any tool that
  calls the API.
- **A small, strict DER reader instead of a dependency** (`der.ts`). The input is hostile by definition (uploaded
  files), so the reader is bounds-checked at every read, rejects indefinite lengths and non-minimal encodings, and caps
  nesting depth (24), node count (20 000) and input size (1 MiB). Every failure is a typed error mapped to a translated
  message; nothing is ever evaluated or rendered as HTML. Random-corruption tests assert that only the typed error can
  escape. ASN.1 text from certificates has control characters removed before it reaches the page.
- **Signatures are verified with WebCrypto** (RSA PKCS#1 v1.5, RSA-PSS, ECDSA P-256/384/521, Ed25519). An algorithm the
  browser cannot verify is reported as *unsupported*, never as valid or forged; a key of the wrong family for the
  signature algorithm is *invalid*.
- **Private keys are only read to derive the public key** (`keys.ts`): RSA (PKCS#1/PKCS#8) and EC keys that carry
  their public point are converted to a SubjectPublicKeyInfo and compared by SHA-256; the private parts are not copied,
  displayed, exported or stored. Encrypted keys are refused with a message (no password prompt). The decoders ignore a
  private key found in their input and say so. The matcher and the ASN.1 inspector are excluded from the opt-in input
  history, and handoff (smart paste, "Send to…") only ever forwards certificates and requests, never keys.
- **Findings are objective and explainable** (expired, expiring, weak hash, short key, no SAN, SAN mismatch, missing
  issuer, signature that does not verify). They describe the certificate; they are not a trust evaluation, which needs
  the platform's root store and revocation data the browser does not expose.
- PKCS#12 (`.pfx`/`.p12`) is not supported: it is an encrypted container whose decryption would put a password in the
  tool. The error says how to export PEM.

## Consequences

- Works offline and has no rate limit, cost or retention to explain.
- Samples are public certificates generated with OpenSSL (`samples.ts`); no private key is committed. Tests that need a
  private key generate one at run time.
- The chain checker validates structure and signatures but not trust or revocation; for what a live server presents,
  see the server-side TLS check ([0035](0035-tls-and-site-inspection.md)), which hands its chain to this tool.
