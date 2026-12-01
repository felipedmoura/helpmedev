<?php

namespace App\Http\Requests\Content;

use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentSort;
use App\Enums\Content\ContentTopic;
use App\Http\Requests\FormRequest;
use Illuminate\Validation\Rule;

final class SearchRequest extends FormRequest
{
    public const int MAX_PER_PAGE = 100;

    /** `topic=backend,devops` is accepted next to `topic[]=backend&topic[]=devops`. */
    protected function prepareForValidation(): void
    {
        $topic = $this->input('topic');

        if (is_string($topic)) {
            $this->merge(['topic' => array_values(array_filter(array_map(trim(...), explode(',', $topic)), static fn (string $value): bool => $value !== ''))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'topic' => ['sometimes', 'array', 'max:5'],
            'topic.*' => ['string', 'distinct', Rule::enum(ContentTopic::class)],
            'kind' => ['sometimes', Rule::enum(ContentKind::class)],
            'technology' => ['sometimes', 'string', 'max:40', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/'],
            'source' => ['sometimes', 'string', 'max:80', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/'],
            'q' => ['sometimes', 'nullable', 'string', 'max:100'],
            // A window counted back from now: 24h, 7d. Larger than a year is treated as a year.
            'since' => ['sometimes', 'string', 'regex:/^[1-9]\d{0,3}[hd]$/'],
            'sort' => ['sometimes', Rule::enum(ContentSort::class)],
            'page' => ['sometimes', 'integer', 'min:1', 'max:1000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:'.self::MAX_PER_PAGE],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'topic' => __('attributes.topic'),
            'topic.*' => __('attributes.topic'),
            'kind' => __('attributes.kind'),
            'technology' => __('attributes.technology'),
            'source' => __('attributes.source'),
            'q' => __('attributes.q'),
            'since' => __('attributes.since'),
            'sort' => __('attributes.sort'),
            'page' => __('attributes.page'),
            'per_page' => __('attributes.per_page'),
        ];
    }
}
