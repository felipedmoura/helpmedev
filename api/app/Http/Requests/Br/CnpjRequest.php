<?php

namespace App\Http\Requests\Br;

use App\Http\Requests\FormRequest;
use App\Rules\Cnpj;

/**
 * @property-read string $cnpj
 */
final class CnpjRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return ['cnpj' => ['required', 'string', new Cnpj]];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['cnpj' => __('attributes.cnpj')];
    }

    protected function prepareForValidation(): void
    {
        $cnpj = $this->input('cnpj');

        if (is_string($cnpj)) {
            $this->merge(['cnpj' => Cnpj::normalize($cnpj)]);
        }
    }
}
