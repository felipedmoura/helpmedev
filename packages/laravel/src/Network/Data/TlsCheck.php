<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

/** Certificate chain, trust, negotiated session and accepted protocol versions of a host. */
final readonly class TlsCheck
{
    /**
     * @param string|null $error Set when no handshake completed: blocked_address, dns_failed, connect_failed, tls_failed, timeout.
     * @param list<ServerCertificate> $chain Leaf first.
     * @param list<TlsProtocol> $protocols
     */
    public function __construct(
        public string $host,
        public int $port,
        public int $durationMs,
        public ?string $error,
        public ?TlsSession $session,
        public ?TlsTrust $trust,
        public array $chain,
        public array $protocols,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            (string) $data['host'],
            (int) $data['port'],
            (int) $data['duration_ms'],
            isset($data['error']) ? (string) $data['error'] : null,
            isset($data['session']) ? TlsSession::fromArray($data['session']) : null,
            isset($data['trust']) ? TlsTrust::fromArray($data['trust']) : null,
            array_map(ServerCertificate::fromArray(...), array_values($data['chain'] ?? [])),
            array_map(TlsProtocol::fromArray(...), array_values($data['protocols'] ?? [])),
        );
    }

    /** Whether the server completes a handshake restricted to this version (for example "TLS 1.3"). */
    public function accepts(string $protocol): bool
    {
        foreach ($this->protocols as $candidate) {
            if ($candidate->name === $protocol) {
                return $candidate->supported;
            }
        }

        return false;
    }

    /** The chain as one PEM bundle, in the order the server sent it. */
    public function pem(): string
    {
        return implode("\n", array_map(static fn (ServerCertificate $certificate): string => trim($certificate->pem), $this->chain))."\n";
    }
}
