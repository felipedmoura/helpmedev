<?php

namespace App\Data\Roadmap;

use App\Enums\Locale;
use App\Enums\Roadmap\RoadmapStatus;
use Carbon\CarbonImmutable;
use Illuminate\Validation\Rule;

/**
 * One entry of the roadmap file, ready for persistence.
 */
final readonly class UpsertData
{
    /**
     * @param array<string, string> $title Locale → text; English required.
     * @param array<string, string> $summary Locale → text; English required.
     * @param list<string> $tags
     */
    public function __construct(
        public string $slug,
        public RoadmapStatus $status,
        public array $title,
        public array $summary,
        public array $tags,
        public ?string $issueUrl,
        public int $position,
        public ?CarbonImmutable $shippedOn,
    ) {}

    /**
     * Validation rules for one roadmap entry (the contract of roadmap.json).
     *
     * @return array<string, mixed>
     */
    public static function rules(): array
    {
        $rules = [
            'slug' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/'],
            'status' => ['required', Rule::enum(RoadmapStatus::class)],
            'title' => ['required', 'array:'.implode(',', Locale::values())],
            'title.'.Locale::fallback()->value => ['required', 'string', 'max:90'],
            'summary' => ['required', 'array:'.implode(',', Locale::values())],
            'summary.'.Locale::fallback()->value => ['required', 'string', 'max:240'],
            'tags' => ['present', 'array', 'max:6'],
            'tags.*' => ['string', 'distinct', 'max:30', 'regex:/^[a-z0-9][a-z0-9.+#-]*$/'],
            'issue_url' => ['nullable', 'url:https', 'max:2048'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:65535'],
            'shipped_on' => ['nullable', 'date_format:Y-m-d', 'required_if:status,'.RoadmapStatus::Done->value],
        ];

        foreach (Locale::cases() as $locale) {
            $rules["title.{$locale->value}"] ??= ['sometimes', 'string', 'max:90'];
            $rules["summary.{$locale->value}"] ??= ['sometimes', 'string', 'max:240'];
        }

        return $rules;
    }

    /**
     * @param array{slug: string, status: string, title: array<string, string>, summary: array<string, string>, tags: list<string>, issue_url?: string|null, position?: int, shipped_on?: string|null} $entry
     *                                                                                                                                                                                                        An entry that already passed {@see self::rules()}.
     */
    public static function fromValidated(array $entry): self
    {
        // jsonb stores object keys in its own canonical order; sorting keeps unchanged entries from looking updated.
        $title = $entry['title'];
        $summary = $entry['summary'];
        ksort($title);
        ksort($summary);

        $status = RoadmapStatus::from($entry['status']);

        return new self(
            slug: $entry['slug'],
            status: $status,
            title: $title,
            summary: $summary,
            tags: $entry['tags'],
            issueUrl: $entry['issue_url'] ?? null,
            position: $entry['position'] ?? 0,
            shippedOn: $status === RoadmapStatus::Done && isset($entry['shipped_on']) ? CarbonImmutable::createFromFormat('Y-m-d', $entry['shipped_on'])?->startOfDay() : null,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function attributes(): array
    {
        return [
            'slug' => $this->slug,
            'status' => $this->status,
            'title' => $this->title,
            'summary' => $this->summary,
            'tags' => $this->tags,
            'issue_url' => $this->issueUrl,
            'position' => $this->position,
            'shipped_on' => $this->shippedOn,
        ];
    }
}
