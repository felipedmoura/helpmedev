<?php

namespace App\Http\Requests\Domain;

use App\Http\Requests\FormRequest;
use App\Rules\PublicHostname;

/**
 * @property-read string $hostname
 */
final class RdapRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            // Service labels (_dmarc…) are valid DNS names but never registrable domains.
            'hostname' => ['required', 'string', 'max:253', 'not_regex:/_/', new PublicHostname],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['hostname' => __('attributes.hostname')];
    }

    protected function prepareForValidation(): void
    {
        $hostname = $this->input('hostname');

        if (is_string($hostname)) {
            $this->merge(['hostname' => rtrim(mb_strtolower(trim($hostname)), '.')]);
        }
    }
}
