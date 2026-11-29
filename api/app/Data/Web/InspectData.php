<?php

namespace App\Data\Web;

use App\Http\Requests\Web\InspectRequest;

/**
 * Validated input for a web inspection.
 */
final readonly class InspectData
{
    public function __construct(
        public string $url,
    ) {}

    public static function fromRequest(InspectRequest $request): self
    {
        return new self(url: $request->url);
    }
}
