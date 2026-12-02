<?php

namespace App\Http\Resources\Web;

use App\Data\Web\FilesResult;
use App\Data\Web\SiteFile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property FilesResult $resource
 */
final class FilesResultResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'origin' => $this->resource->origin,
            'duration_ms' => $this->resource->durationMs,
            'files' => array_map(static fn (SiteFile $file): array => [
                'name' => $file->name,
                'path' => $file->path,
                'final_url' => $file->finalUrl,
                'status' => $file->status,
                'content_type' => $file->contentType,
                'bytes' => $file->bytes,
                'truncated' => $file->truncated,
                'body' => $file->body,
                'error' => $file->error,
                'duration_ms' => $file->durationMs,
            ], $this->resource->files),
        ];
    }

    /**
     * The response carries third-party content fetched for this request only: never stored by shared caches.
     *
     * @param JsonResponse $response
     */
    public function withResponse(Request $request, $response): void
    {
        $response->headers->set('Cache-Control', 'no-store');
    }
}
