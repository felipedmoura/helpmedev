<?php

namespace App\Http\Requests\ExternalResource;

use App\Enums\ExternalResource\ResourceSection;
use App\Http\Requests\FormRequest;
use Illuminate\Validation\Rule;

final class FacetsRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'section' => ['sometimes', Rule::enum(ResourceSection::class)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['section' => __('attributes.section')];
    }

    public function section(): ?ResourceSection
    {
        return ResourceSection::tryFrom((string) $this->validated('section'));
    }
}
