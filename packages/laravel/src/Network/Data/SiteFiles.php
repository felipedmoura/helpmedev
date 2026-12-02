<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

/** The home page and the public files (robots.txt, sitemap.xml, security.txt, llms.txt) of a site's origin. */
final readonly class SiteFiles
{
    /** @param  non-empty-list<SiteFile>  $files */
    public function __construct(
        public string $origin,
        public int $durationMs,
        public array $files,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self((string) $data['origin'], (int) $data['duration_ms'], array_map(SiteFile::fromArray(...), array_values($data['files'])));
    }

    public function file(string $name): ?SiteFile
    {
        foreach ($this->files as $file) {
            if ($file->name === $name) {
                return $file;
            }
        }

        return null;
    }
}
