<?php

namespace App\Http\Requests\Dns;

use App\Http\Requests\FormRequest;
use App\Rules\PublicIp;

/**
 * @property-read string $ip
 */
final class ReverseRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'ip' => ['required', 'string', 'max:45', new PublicIp],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['ip' => __('attributes.ip')];
    }

    protected function prepareForValidation(): void
    {
        $ip = $this->input('ip');

        if (is_string($ip)) {
            $this->merge(['ip' => mb_strtolower(trim($ip))]);
        }
    }
}
