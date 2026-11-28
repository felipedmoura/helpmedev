<?php

namespace App\Data\Meta;

use App\Enums\Locale;

final readonly class ApiInfo
{
    /**
     * @param list<Locale> $locales
     */
    public function __construct(
        public string $name,
        public string $version,
        public string $apiVersion,
        public Locale $locale,
        public array $locales,
        public ?string $documentationUrl,
    ) {}
}
