<?php

namespace App\Data\Content;

use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentTopic;
use Illuminate\Validation\Rule;

/**
 * One entry of `database/data/content-sources.json`: the policy of a source, never its runtime state.
 */
final readonly class SourceUpsertData
{
    /**
     * @param array<string, mixed> $config Validated by the connector's own rules.
     * @param list<string> $defaultTopics
     */
    public function __construct(
        public string $slug,
        public ConnectorType $connector,
        public string $name,
        public string $homepageUrl,
        public array $config,
        public bool $enabled,
        public bool $autoPublish,
        public int $reliability,
        public int $intervalMinutes,
        public array $defaultTopics,
    ) {}

    /**
     * Rules of the entry itself. The connector's rules for `config` are applied separately, once the connector is
     * known.
     *
     * @return array<string, mixed>
     */
    public static function rules(): array
    {
        return [
            'slug' => ['required', 'string', 'max:80', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/'],
            'connector' => ['required', Rule::enum(ConnectorType::class)],
            'name' => ['required', 'string', 'max:120'],
            'homepage_url' => ['required', 'url:https', 'max:2048'],
            'config' => ['present', 'array'],
            'enabled' => ['sometimes', 'boolean'],
            'auto_publish' => ['sometimes', 'boolean'],
            'reliability' => ['required', 'integer', 'min:0', 'max:100'],
            'interval_minutes' => ['required', 'integer', 'min:5', 'max:10080'],
            'default_topics' => ['sometimes', 'array', 'max:5'],
            'default_topics.*' => ['string', 'distinct', Rule::enum(ContentTopic::class)],
        ];
    }

    /**
     * @param array{slug: string, connector: string, name: string, homepage_url: string, config: array<string, mixed>, enabled?: bool, auto_publish?: bool, reliability: int, interval_minutes: int, default_topics?: list<string>} $entry
     *                                                                                                                                                                                                                                     An entry that already passed {@see self::rules()} and its connector's config rules.
     */
    public static function fromValidated(array $entry): self
    {
        return new self(
            slug: $entry['slug'],
            connector: ConnectorType::from($entry['connector']),
            name: $entry['name'],
            homepageUrl: $entry['homepage_url'],
            config: self::sortKeys($entry['config']),
            enabled: $entry['enabled'] ?? true,
            autoPublish: $entry['auto_publish'] ?? true,
            reliability: $entry['reliability'],
            intervalMinutes: $entry['interval_minutes'],
            defaultTopics: $entry['default_topics'] ?? [],
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function attributes(): array
    {
        return [
            'slug' => $this->slug,
            'connector' => $this->connector,
            'name' => $this->name,
            'homepage_url' => $this->homepageUrl,
            'config' => $this->config,
            'enabled' => $this->enabled,
            'auto_publish' => $this->autoPublish,
            'reliability' => $this->reliability,
            'interval_minutes' => $this->intervalMinutes,
            'default_topics' => $this->defaultTopics,
        ];
    }

    /**
     * jsonb stores object keys ordered by length and then bytes, whatever order they were written in. Writing them in
     * that order makes the stored value compare equal to the file's, so an unchanged entry is not reported as updated
     * on every sync. Lists keep their order.
     *
     * @param array<array-key, mixed> $value
     * @return array<array-key, mixed>
     */
    private static function sortKeys(array $value): array
    {
        foreach ($value as $key => $item) {
            if (is_array($item)) {
                $value[$key] = self::sortKeys($item);
            }
        }

        if (!array_is_list($value)) {
            uksort($value, static fn (int|string $a, int|string $b): int => [strlen((string) $a), 0] <=> [strlen((string) $b), 0] ?: strcmp((string) $a, (string) $b));
        }

        return $value;
    }
}
