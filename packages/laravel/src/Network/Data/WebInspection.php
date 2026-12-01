<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

/** Redirect chain, response headers and TLS certificate of a public URL. */
final readonly class WebInspection
{
    /** @param  non-empty-list<InspectionHop>  $hops */
    public function __construct(
        public string $url,
        public string $finalUrl,
        public int $durationMs,
        public bool $tooManyRedirects,
        public array $hops,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            (string) $data['url'],
            (string) $data['final_url'],
            (int) $data['duration_ms'],
            (bool) $data['too_many_redirects'],
            array_map(InspectionHop::fromArray(...), array_values($data['hops'])),
        );
    }

    public function lastHop(): InspectionHop
    {
        return $this->hops[array_key_last($this->hops)];
    }
}
