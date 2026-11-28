<?php

namespace App\Http\Requests\ExternalResource;

use App\Enums\ExternalResource\ResourceKind;
use App\Enums\ExternalResource\ResourceSection;
use App\Http\Requests\FormRequest;
use Illuminate\Validation\Rule;

final class SearchRequest extends FormRequest
{
    public const int MAX_PER_PAGE = 48;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'section' => ['sometimes', Rule::enum(ResourceSection::class)],
            'kind' => ['sometimes', Rule::enum(ResourceKind::class)],
            'tag' => ['sometimes', 'string', 'max:40'],
            'q' => ['sometimes', 'nullable', 'string', 'max:100'],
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
            'section' => __('attributes.section'),
            'kind' => __('attributes.kind'),
            'tag' => __('attributes.tag'),
            'q' => __('attributes.q'),
            'page' => __('attributes.page'),
            'per_page' => __('attributes.per_page'),
        ];
    }
}
