<?php

namespace App\Data\Tls;

use UnexpectedValueException;

final readonly class CheckResult
{
    /**
     * @param list<Certificate> $chain
     * @param list<Protocol> $protocols
     */
    public function __construct(
        public string $host,
        public int $port,
        public int $durationMs,
        public ?string $error,
        public ?Session $session,
        public ?Trust $trust,
        public array $chain,
        public array $protocols,
    ) {}

    /**
     * Builds the result from a netkit response payload (see services/netkit/api/openapi.yaml).
     *
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException When the payload does not match the contract.
     */
    public static function fromNetkit(array $payload): self
    {
        if (!is_string($payload['host'] ?? null) || !is_int($payload['port'] ?? null) || !is_int($payload['duration_ms'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit TLS check payload.');
        }

        $error = is_string($payload['error'] ?? null) ? $payload['error'] : null;
        $session = $payload['session'] ?? null;
        $trust = $payload['trust'] ?? null;

        // Either the handshake failed (a code and nothing else) or a session and a verdict are present.
        if ($error === null && (!is_array($session) || !is_array($trust))) {
            throw new UnexpectedValueException('Malformed netkit TLS check payload: missing session.');
        }

        return new self(
            host: $payload['host'],
            port: $payload['port'],
            durationMs: $payload['duration_ms'],
            error: $error,
            session: is_array($session) ? self::session($session) : null,
            trust: is_array($trust) ? self::trust($trust) : null,
            chain: array_values(array_map(
                static fn (mixed $certificate): Certificate => Certificate::fromNetkit(is_array($certificate) ? $certificate : throw new UnexpectedValueException('Malformed netkit certificate.')),
                is_array($payload['chain'] ?? null) ? $payload['chain'] : [],
            )),
            protocols: array_values(array_map(
                static fn (mixed $protocol): Protocol => is_array($protocol) && is_string($protocol['name'] ?? null) && is_bool($protocol['supported'] ?? null)
                    ? new Protocol($protocol['name'], $protocol['supported'])
                    : throw new UnexpectedValueException('Malformed netkit protocol.'),
                is_array($payload['protocols'] ?? null) ? $payload['protocols'] : [],
            )),
        );
    }

    /**
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException
     */
    private static function session(array $payload): Session
    {
        if (!is_string($payload['version'] ?? null) || !is_string($payload['cipher_suite'] ?? null) || !is_bool($payload['ocsp_stapled'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit TLS session.');
        }

        return new Session(
            version: $payload['version'],
            cipherSuite: $payload['cipher_suite'],
            alpn: is_string($payload['alpn'] ?? null) && $payload['alpn'] !== '' ? $payload['alpn'] : null,
            ocspStapled: $payload['ocsp_stapled'],
        );
    }

    /**
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException
     */
    private static function trust(array $payload): Trust
    {
        if (!is_bool($payload['trusted'] ?? null) || !is_bool($payload['hostname_matches'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit TLS trust.');
        }

        return new Trust(
            trusted: $payload['trusted'],
            hostnameMatches: $payload['hostname_matches'],
            verifyError: is_string($payload['verify_error'] ?? null) && $payload['verify_error'] !== '' ? $payload['verify_error'] : null,
        );
    }
}
