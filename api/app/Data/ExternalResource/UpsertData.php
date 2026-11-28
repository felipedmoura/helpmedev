<?php

namespace App\Data\ExternalResource;

use App\Enums\ExternalResource\ResourceKind;
use App\Enums\Locale;
use Illuminate\Validation\Rule;

/**
 * One entry of the curated catalog file, ready for persistence.
 */
final readonly class UpsertData
{
    /**
     * @param array<string, string> $description Locale → text; English required.
     * @param list<string> $tags Lowercase, unique.
     */
    public function __construct(
        public string $slug,
        public ResourceKind $kind,
        public string $name,
        public string $url,
        public array $description,
        public array $tags,
        public ?string $repositoryUrl,
        public ?string $license,
        public bool $featured,
    ) {}

    /**
     * Validation rules for one catalog entry (the contract of resources.json).
     *
     * @return array<string, mixed>
     */
    public static function rules(): array
    {
        $rules = [
            'slug' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/'],
            'kind' => ['required', Rule::enum(ResourceKind::class)],
            'name' => ['required', 'string', 'max:120'],
            'url' => ['required', 'url:https', 'max:2048'],
            'description' => ['required', 'array:'.implode(',', Locale::values())],
            'description.'.Locale::fallback()->value => ['required', 'string', 'max:300'],
            'tags' => ['present', 'array', 'max:12'],
            'tags.*' => ['string', 'distinct', 'max:40', 'regex:/^[a-z0-9][a-z0-9.+#-]*$/'],
            'repository_url' => ['nullable', 'url:https', 'max:2048'],
            'license' => ['nullable', 'string', 'max:64'],
            'featured' => ['sometimes', 'boolean'],
        ];

        foreach (Locale::cases() as $locale) {
            $rules["description.{$locale->value}"] ??= ['sometimes', 'string', 'max:300'];
        }

        return $rules;
    }

    /**
     * @param array{slug: string, kind: string, name: string, url: string, description: array<string, string>, tags: list<string>, repository_url?: string|null, license?: string|null, featured?: bool} $entry
     *                                                                                                                                                                                                          An entry that already passed {@see self::rules()}.
     */
    public static function fromValidated(array $entry): self
    {
        // jsonb stores object keys in its own canonical order (length, then bytes); sorting
        // here keeps re-syncs of unchanged entries from being detected as updates.
        $description = $entry['description'];
        ksort($description);

        return new self(
            slug: $entry['slug'],
            kind: ResourceKind::from($entry['kind']),
            name: $entry['name'],
            url: $entry['url'],
            description: $description,
            tags: $entry['tags'],
            repositoryUrl: $entry['repository_url'] ?? null,
            license: $entry['license'] ?? null,
            featured: $entry['featured'] ?? false,
        );
    }

    /**
     * Column values for the model.
     *
     * @return array<string, mixed>
     */
    public function attributes(): array
    {
        return [
            'slug' => $this->slug,
            'kind' => $this->kind,
            'name' => $this->name,
            'url' => $this->url,
            'description' => $this->description,
            'tags' => $this->tags,
            'repository_url' => $this->repositoryUrl,
            'license' => $this->license,
            'featured' => $this->featured,
        ];
    }
}
