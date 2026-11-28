<?php

namespace App\Console\Commands;

use App\Data\ExternalResource\UpsertData;
use App\Services\ExternalResourceService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use JsonException;
use Throwable;

/**
 * The catalog file is the source of truth: contributions are pull requests to
 * database/data/resources.json, and this command (run on every deploy by the
 * `migrate` Compose service) makes the database match it.
 */
#[Signature('resources:sync {--path= : Catalog file (defaults to database/data/resources.json)}')]
#[Description('Sync the curated external resources catalog from its JSON file')]
final class SyncResourcesCommand extends Command
{
    /**
     * @throws Throwable
     */
    public function handle(ExternalResourceService $service): int
    {
        $path = (string) ($this->option('path') ?: database_path('data/resources.json'));

        try {
            $entries = $this->parse($path);
        } catch (JsonException $e) {
            $this->error("Invalid JSON in {$path}: {$e->getMessage()}");

            return self::FAILURE;
        }

        if ($entries === null) {
            return self::FAILURE;
        }

        $report = $service->sync($entries);

        $this->info(sprintf(
            'Catalog synced: %d created, %d updated, %d unchanged, %d deleted.',
            $report->created,
            $report->updated,
            $report->unchanged,
            $report->deleted,
        ));

        return self::SUCCESS;
    }

    /**
     * @return list<UpsertData>|null Null when validation failed (errors are printed).
     *
     * @throws JsonException
     */
    private function parse(string $path): ?array
    {
        if (!is_file($path)) {
            $this->error("Catalog file not found: {$path}");

            return null;
        }

        $decoded = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        $list = Validator::make(['entries' => $decoded], [
            'entries' => ['required', 'list'],
            'entries.*' => ['array'],
            'entries.*.slug' => ['distinct'],
        ]);

        if ($list->fails()) {
            return $this->reportErrors(array_values($list->errors()->all()));
        }

        /** @var list<array<string, mixed>> $decoded */
        $entries = [];
        $errors = [];

        // Each entry is validated on its own so rules like `distinct` apply within the entry.
        foreach ($decoded as $index => $entry) {
            $validator = Validator::make($entry, UpsertData::rules());
            $label = is_string($entry['slug'] ?? null) ? $entry['slug'] : "#{$index}";

            if ($validator->fails()) {
                array_push($errors, ...array_map(static fn (string $error): string => "[{$label}] {$error}", $validator->errors()->all()));

                continue;
            }

            /** @var array{slug: string, kind: string, name: string, url: string, description: array<string, string>, tags: list<string>, repository_url?: string|null, license?: string|null, featured?: bool} $validated */
            $validated = $validator->validated();
            $entries[] = $validated;
        }

        if ($errors !== []) {
            return $this->reportErrors($errors);
        }

        return array_map(UpsertData::fromValidated(...), $entries);
    }

    /**
     * @param list<string> $errors
     */
    private function reportErrors(array $errors): null
    {
        foreach ($errors as $error) {
            $this->error($error);
        }

        return null;
    }
}
