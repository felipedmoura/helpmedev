<?php

namespace App\Data\Web;

use App\Http\Requests\Web\FilesRequest;

/**
 * Validated input for reading a site's public files.
 */
final readonly class FilesData
{
    public function __construct(
        public string $url,
    ) {}

    public static function fromRequest(FilesRequest $request): self
    {
        return new self(url: $request->url);
    }
}
