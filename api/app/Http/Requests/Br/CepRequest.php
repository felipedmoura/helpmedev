<?php

namespace App\Http\Requests\Br;

use App\Http\Requests\FormRequest;
use App\Rules\Cep;

/**
 * @property-read string $cep
 */
final class CepRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return ['cep' => ['required', 'string', new Cep]];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['cep' => __('attributes.cep')];
    }

    protected function prepareForValidation(): void
    {
        $cep = $this->input('cep');

        if (is_string($cep)) {
            $this->merge(['cep' => Cep::normalize($cep)]);
        }
    }
}
