<?php

namespace App\Services\Content;

use App\Data\Content\SourceUpsertData;
use App\Enums\Content\ConnectorType;
use App\Exceptions\Content\InvalidSourceCatalogException;
use App\Services\Content\Connectors\ConnectorRegistry;
use Illuminate\Support\Facades\Validator;
use JsonException;

/**
 * Reads and validates the sources file (`database/data/content-sources.json`): each entry against the common rules
 * and against the rules of its own connector, with unknown config keys refused so a typo cannot silently do nothing.
 */
final class SourceCatalog
{
    public function __construct(
        private readonly ConnectorRegistry $connectors,
    ) {}

    /**
     * @return list<SourceUpsertData>
     *
     * @throws InvalidSourceCatalogException
     */
    public function load(string $path): array
    {
        if (!is_file($path)) {
            throw new InvalidSourceCatalogException(["Sources file not found: {$path}"]);
        }

        try {
            $decoded = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $e) {
            throw new InvalidSourceCatalogException(["Invalid JSON in {$path}: {$e->getMessage()}"]);
        }

        $list = Validator::make(['entries' => $decoded], [
            'entries' => ['required', 'list'],
            'entries.*' => ['array'],
            'entries.*.slug' => ['distinct'],
        ]);

        if ($list->fails()) {
            throw new InvalidSourceCatalogException(array_values($list->errors()->all()));
        }

        /** @var list<array<string, mixed>> $decoded */
        $entries = [];
        $errors = [];

        foreach ($decoded as $index => $entry) {
            $label = is_string($entry['slug'] ?? null) ? $entry['slug'] : "#{$index}";
            $problems = $this->problems($entry);

            if ($problems !== []) {
                array_push($errors, ...array_map(static fn (string $problem): string => "[{$label}] {$problem}", $problems));

                continue;
            }

            /** @var array{slug: string, connector: string, name: string, homepage_url: string, config: array<string, mixed>, enabled?: bool, auto_publish?: bool, reliability: int, interval_minutes: int, default_topics?: list<string>} $entry */
            $entries[] = SourceUpsertData::fromValidated($entry);
        }

        if ($errors !== []) {
            throw new InvalidSourceCatalogException($errors);
        }

        return $entries;
    }

    /**
     * @param array<string, mixed> $entry
     * @return list<string>
     */
    private function problems(array $entry): array
    {
        $base = Validator::make($entry, SourceUpsertData::rules());

        if ($base->fails()) {
            return array_values($base->errors()->all());
        }

        $connector = $this->connectors->get(ConnectorType::from((string) $entry['connector']));
        $rules = $connector::configRules();
        $config = Validator::make(['config' => $entry['config']], ['config' => ['array'], ...$this->prefix($rules)]);
        $problems = array_values($config->errors()->all());

        $known = array_unique(array_map(static fn (string $key): string => explode('.', $key)[0], array_keys($rules)));
        $unknown = array_diff(array_keys((array) $entry['config']), $known);

        if ($unknown !== []) {
            $problems[] = 'config has unknown keys: '.implode(', ', $unknown).'.';
        }

        return $problems;
    }

    /**
     * @param array<string, mixed> $rules
     * @return array<string, mixed>
     */
    private function prefix(array $rules): array
    {
        $prefixed = [];

        foreach ($rules as $key => $rule) {
            $prefixed["config.{$key}"] = $rule;
        }

        return $prefixed;
    }
}
