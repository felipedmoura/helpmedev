<?php

namespace App\Data\Web;

use UnexpectedValueException;

final readonly class FilesResult
{
    /**
     * @param list<SiteFile> $files
     */
    public function __construct(
        public string $origin,
        public int $durationMs,
        public array $files,
    ) {}

    /**
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException When the payload does not match the contract.
     */
    public static function fromNetkit(array $payload): self
    {
        $files = $payload['files'] ?? null;

        if (!is_string($payload['origin'] ?? null) || !is_int($payload['duration_ms'] ?? null) || !is_array($files) || $files === []) {
            throw new UnexpectedValueException('Malformed netkit site files payload.');
        }

        return new self(
            origin: $payload['origin'],
            durationMs: $payload['duration_ms'],
            files: array_values(array_map(
                static fn (mixed $file): SiteFile => SiteFile::fromNetkit(is_array($file) ? $file : throw new UnexpectedValueException('Malformed netkit site file.')),
                $files,
            )),
        );
    }
}
