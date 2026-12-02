<?php

namespace App\Services;

use App\Data\Web\FilesData;
use App\Data\Web\FilesResult;
use App\Data\Web\SiteFile;
use App\Events\Web\SiteFilesRead;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Support\Facades\Log;
use UnexpectedValueException;

final class SiteFilesService
{
    public function __construct(
        private readonly NetkitClient $netkit,
    ) {}

    /**
     * Reads the files live. Results are never cached or stored: they are third-party content fetched for one request.
     *
     * @throws NetkitUnavailableException
     */
    public function read(FilesData $data): FilesResult
    {
        try {
            $result = FilesResult::fromNetkit($this->netkit->readSiteFiles($data));
        } catch (UnexpectedValueException $e) {
            Log::warning('netkit.contract_violation', ['operation' => 'web.files', 'reason' => $e->getMessage()]);

            throw new NetkitUnavailableException($e);
        }

        event(new SiteFilesRead(
            found: count(array_filter($result->files, static fn (SiteFile $file): bool => $file->body !== null)),
            failed: count(array_filter($result->files, static fn (SiteFile $file): bool => $file->error !== null)),
            durationMs: $result->durationMs,
        ));

        return $result;
    }
}
