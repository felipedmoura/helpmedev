<?php

namespace App\Http\Requests\Web;

use App\Http\Requests\FormRequest;
use App\Rules\PublicUrl;

/**
 * @property-read string $url
 */
final class InspectRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'url' => ['required', 'string', 'max:'.PublicUrl::MAX_LENGTH, new PublicUrl],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['url' => __('attributes.url')];
    }

    protected function prepareForValidation(): void
    {
        $url = $this->input('url');

        if (is_string($url)) {
            $this->merge(['url' => PublicUrl::normalize($url)]);
        }
    }
}
