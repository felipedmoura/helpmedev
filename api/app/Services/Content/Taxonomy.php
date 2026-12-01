<?php

namespace App\Services\Content;

use App\Data\Content\Technology;
use App\Enums\Content\ContentTopic;
use InvalidArgumentException;
use JsonException;

/**
 * The classification vocabulary: which words signal which topic and which technologies exist. It is rule data kept in
 * `database/data/taxonomy.json`, validated when loaded so a bad edit fails loudly instead of silently misclassifying.
 */
final class Taxonomy
{
    /** @var array<string, string> normalized keyword → topic value (first topic that lists it wins) */
    private array $keywordTopics = [];

    /** @var array<string, string> normalized alias → technology id */
    private array $aliasTechnologies = [];

    /**
     * @param array<string, list<string>> $keywords Topic value → keywords.
     * @param array<string, Technology> $technologies Technology id → technology.
     */
    private function __construct(
        private readonly array $keywords,
        private readonly array $technologies,
    ) {
        foreach ($keywords as $topic => $terms) {
            foreach ($terms as $term) {
                $this->keywordTopics[self::normalize($term)] ??= $topic;
            }
        }

        foreach ($technologies as $technology) {
            foreach ($technology->aliases as $alias) {
                $this->aliasTechnologies[self::normalize($alias)] = $technology->id;
            }
        }
    }

    /**
     * @throws InvalidArgumentException When the file is unreadable or breaks the taxonomy rules.
     */
    public static function fromFile(string $path): self
    {
        if (!is_file($path)) {
            throw new InvalidArgumentException("Taxonomy file not found: {$path}");
        }

        try {
            $data = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $e) {
            throw new InvalidArgumentException("Invalid JSON in {$path}: {$e->getMessage()}", previous: $e);
        }

        return self::fromArray(is_array($data) ? $data : []);
    }

    /**
     * @param array<array-key, mixed> $data
     *
     * @throws InvalidArgumentException
     */
    public static function fromArray(array $data): self
    {
        $topics = is_array($data['topics'] ?? null) ? $data['topics'] : [];
        $technologies = is_array($data['technologies'] ?? null) ? $data['technologies'] : [];

        $keywords = self::parseTopics($topics);
        $parsed = self::parseTechnologies($technologies);

        self::assertParents($parsed);

        return new self($keywords, $parsed);
    }

    /**
     * Lowercase with runs of whitespace, hyphens and underscores collapsed, so a source tag such as
     * `machine-learning` finds the keyword "machine learning".
     */
    public static function normalize(string $term): string
    {
        return trim((string) preg_replace('/[\s_\-]+/u', ' ', mb_strtolower($term)));
    }

    /**
     * @return array<string, list<string>> Topic value → keywords, as written.
     */
    public function keywords(): array
    {
        return $this->keywords;
    }

    /**
     * @return array<string, Technology>
     */
    public function technologies(): array
    {
        return $this->technologies;
    }

    public function technology(string $id): ?Technology
    {
        return $this->technologies[$id] ?? null;
    }

    /** The technology a tag or alias names, if any. */
    public function technologyForTerm(string $term): ?Technology
    {
        $id = $this->aliasTechnologies[self::normalize($term)] ?? null;

        return $id === null ? null : $this->technologies[$id];
    }

    /** The topic a tag names directly ("machine-learning", "security"), if any. */
    public function topicForTerm(string $term): ?ContentTopic
    {
        $topic = $this->keywordTopics[self::normalize($term)] ?? null;

        return $topic === null ? null : ContentTopic::from($topic);
    }

    /**
     * Technologies that build directly on the given one (php → laravel, symfony).
     *
     * @return list<Technology>
     */
    public function children(string $id): array
    {
        return array_values(array_filter(
            $this->technologies,
            static fn (Technology $technology): bool => in_array($id, $technology->parents, true),
        ));
    }

    /**
     * Every technology the given one builds on, nearest first (laravel → php).
     *
     * @return list<string>
     */
    public function ancestors(string $id): array
    {
        $found = [];
        $queue = $this->technologies[$id]->parents ?? [];

        while ($queue !== []) {
            $parent = array_shift($queue);

            if (in_array($parent, $found, true)) {
                continue;
            }

            $found[] = $parent;
            array_push($queue, ...($this->technologies[$parent]->parents ?? []));
        }

        return $found;
    }

    /**
     * @param array<array-key, mixed> $topics
     * @return array<string, list<string>>
     */
    private static function parseTopics(array $topics): array
    {
        $keywords = [];

        foreach (ContentTopic::cases() as $topic) {
            $entry = $topics[$topic->value] ?? null;
            $terms = is_array($entry) && is_array($entry['keywords'] ?? null) ? $entry['keywords'] : [];

            if ($terms === []) {
                throw new InvalidArgumentException("Taxonomy topic [{$topic->value}] needs at least one keyword.");
            }

            foreach ($terms as $term) {
                if (!is_string($term) || trim($term) === '' || $term !== mb_strtolower($term)) {
                    throw new InvalidArgumentException("Taxonomy topic [{$topic->value}] has an invalid keyword: keywords are non-empty lowercase strings.");
                }
            }

            $keywords[$topic->value] = array_values(array_unique($terms));
        }

        $unknown = array_diff(array_keys($topics), ContentTopic::values());

        if ($unknown !== []) {
            throw new InvalidArgumentException('Taxonomy has unknown topics: '.implode(', ', $unknown).'.');
        }

        return $keywords;
    }

    /**
     * @param array<array-key, mixed> $technologies
     * @return array<string, Technology>
     */
    private static function parseTechnologies(array $technologies): array
    {
        $parsed = [];
        $aliases = [];

        foreach ($technologies as $entry) {
            if (!is_array($entry) || !is_string($entry['id'] ?? null) || !preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $entry['id'])) {
                throw new InvalidArgumentException('Every taxonomy technology needs a kebab-case id.');
            }

            $id = $entry['id'];

            if (isset($parsed[$id])) {
                throw new InvalidArgumentException("Taxonomy technology [{$id}] is defined twice.");
            }

            if (!is_string($entry['name'] ?? null) || $entry['name'] === '') {
                throw new InvalidArgumentException("Taxonomy technology [{$id}] needs a name.");
            }

            $terms = self::strings($entry['aliases'] ?? null, "Taxonomy technology [{$id}] aliases");

            if ($terms === []) {
                throw new InvalidArgumentException("Taxonomy technology [{$id}] needs at least one alias.");
            }

            foreach ($terms as $alias) {
                $key = self::normalize($alias);

                if ($key === '' || $alias !== mb_strtolower($alias)) {
                    throw new InvalidArgumentException("Taxonomy technology [{$id}] has an invalid alias: aliases are non-empty lowercase strings.");
                }

                if (isset($aliases[$key])) {
                    throw new InvalidArgumentException("Taxonomy alias [{$alias}] belongs to both [{$aliases[$key]}] and [{$id}].");
                }

                $aliases[$key] = $id;
            }

            $topics = array_map(
                static fn (string $value): ContentTopic => ContentTopic::tryFrom($value)
                    ?? throw new InvalidArgumentException("Taxonomy technology [{$id}] has unknown topic [{$value}]."),
                self::strings($entry['topics'] ?? null, "Taxonomy technology [{$id}] topics"),
            );

            $parsed[$id] = new Technology(
                id: $id,
                name: $entry['name'],
                aliases: $terms,
                topics: $topics,
                parents: self::strings($entry['parents'] ?? [], "Taxonomy technology [{$id}] parents"),
            );
        }

        return $parsed;
    }

    /**
     * @param array<string, Technology> $technologies
     */
    private static function assertParents(array $technologies): void
    {
        foreach ($technologies as $technology) {
            foreach ($technology->parents as $parent) {
                if (!isset($technologies[$parent])) {
                    throw new InvalidArgumentException("Taxonomy technology [{$technology->id}] has unknown parent [{$parent}].");
                }
            }
        }

        // Depth-first walk with an "in progress" set: reaching an in-progress id means a cycle.
        $done = [];
        $visit = function (string $id, array $path) use (&$visit, &$done, $technologies): void {
            if (in_array($id, $path, true)) {
                throw new InvalidArgumentException('Taxonomy parents form a cycle: '.implode(' → ', [...$path, $id]).'.');
            }

            if (isset($done[$id])) {
                return;
            }

            foreach ($technologies[$id]->parents as $parent) {
                $visit($parent, [...$path, $id]);
            }

            $done[$id] = true;
        };

        foreach (array_keys($technologies) as $id) {
            $visit($id, []);
        }
    }

    /**
     * @return list<string>
     */
    private static function strings(mixed $value, string $label): array
    {
        if (!is_array($value) || array_filter($value, static fn (mixed $item): bool => !is_string($item)) !== []) {
            throw new InvalidArgumentException("{$label} must be a list of strings.");
        }

        /** @var list<string> */
        return array_values($value);
    }
}
